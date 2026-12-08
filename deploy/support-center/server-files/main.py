import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from pydantic import BaseModel as _BaseModel, Field as _Field
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, Response
from starlette.concurrency import run_in_threadpool

from .config import settings
from .models.schemas import (
    ChatRequest, ChatResponse, OrderLookupRequest, OrderLookupResponse,
    HandoffRequest, HandoffResponse, HandoffRecord, FeedbackRequest, WidgetConfig, SpeechRequest,
    TicketDetail, AgentAction, AgentReply, ResolveRequest, SessionUpdates, LiveMessage, ReassignRequest,
)
from .models.database import db
from .services.bangla_tts import TTSBusyError, TTSUnavailableError, bangla_tts_service
from .services.llm_service import llm_service, LiveChatResult
from .services.conversation import handle_customer_message, ConversationError
from .services.voice import register_voice_routes
from .services.phone import register_phone_routes
from .services.recording import register_recording_routes
from .services.video import register_video_routes, video_state_for_session
from .services.meeting_assistant import register_meeting_assistant_routes
from .services.agent_auth import require_agent, register_agent_routes, reroute_open_tickets, ROLE_RANK
from .services.monitoring import register_monitoring_routes
from .services.kb_admin import register_kb_routes, welcome_message as kb_welcome_message
from .services.rate_limit import rate_limiter
from .services import book_assistant
from .services.tools import tools, mask_pii

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("support_assistant")

app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.1.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS: set ALLOWED_ORIGINS="https://shop.example.com,https://www.example.com" in production.
_allow_all = settings.ALLOWED_ORIGINS == ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=not _allow_all,  # credentials are never valid with a wildcard origin
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-Admin-Key", "Authorization"],
)
if _allow_all:
    logger.warning("ALLOWED_ORIGINS is '*'. Restrict it to your store domains before going live.")

WIDGET_DIR = Path(__file__).resolve().parent.parent.parent / "widget"
DEMO_DIR = Path(__file__).resolve().parent.parent.parent / "demo"
AGENT_DIR = Path(__file__).resolve().parent.parent.parent / "agent"
LANDING_DIR = Path(__file__).resolve().parent.parent.parent / "landing"

if WIDGET_DIR.exists():
    app.mount("/static/widget", StaticFiles(directory=str(WIDGET_DIR)), name="widget")

register_voice_routes(app)
register_phone_routes(app)
register_video_routes(app)
register_recording_routes(app)
register_agent_routes(app)
register_monitoring_routes(app)
register_kb_routes(app)
register_meeting_assistant_routes(app)


@app.get("/widget.js", response_class=FileResponse)
async def serve_widget_script():
    widget_file = WIDGET_DIR / "widget.js"
    if not widget_file.exists():
        raise HTTPException(status_code=404, detail="widget.js not found")
    return FileResponse(
        widget_file,
        media_type="application/javascript",
        headers={"Cache-Control": "no-cache"}
    )


@app.get("/", response_class=FileResponse, include_in_schema=False)
async def serve_landing():
    page = LANDING_DIR / "index.html"
    if not page.exists():
        raise HTTPException(status_code=404, detail="landing/index.html not found")
    return FileResponse(page, media_type="text/html", headers={"Cache-Control": "no-cache"})


@app.get("/demo", response_class=FileResponse)
async def serve_demo():
    demo_file = DEMO_DIR / "index.html"
    if not demo_file.exists():
        raise HTTPException(status_code=404, detail="demo/index.html not found")
    return FileResponse(demo_file, media_type="text/html")


@app.get("/agent", response_class=FileResponse)
async def serve_agent_console():
    console = AGENT_DIR / "index.html"
    if not console.exists():
        raise HTTPException(status_code=404, detail="agent/index.html not found")
    return FileResponse(console, media_type="text/html", headers={"Cache-Control": "no-cache"})


@app.get("/api/v1/health")
async def health_check():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "version": "1.1.0",
        "ai_enabled": settings.AI_ENABLED,
        "llm_configured": bool(settings.GEMINI_API_KEY),
    }


@app.get("/api/v1/widget/config", response_model=WidgetConfig)
async def get_widget_config(assistant_id: str = "default"):
    book = book_assistant.book_for(assistant_id)
    if book:
        return WidgetConfig(
            assistant_id=assistant_id,
            bot_name=f"{book['name_bn']} ({book['name_en']})",
            brand_title="ARGG Publications",
            welcome_message=book_assistant.widget_welcome(),
            voice_greeting=book_assistant.VOICE_GREETING,
            primary_color="#7c2d12",
            suggested_prompts=["বইটির মূল বিষয় কী?", "অধ্যায়গুলো কী কী?", "What does the book say about education?"],
        )
    return WidgetConfig(
        assistant_id=assistant_id,
        bot_name="Support AI",
        brand_title="Customer Assistant",
        welcome_message=kb_welcome_message(),
        primary_color="#2563eb",
        suggested_prompts=[
            "Track order ORD-1001",
            "Where do you deliver?",
            "How long does delivery take?",
            "What is your return policy?"
        ]
    )


@app.post("/api/v1/chat", response_model=ChatResponse)
async def chat_endpoint(payload: ChatRequest, request: Request):
    rate_limiter.check(request, "chat", settings.RATE_LIMIT_CHAT_PER_MIN)
    try:
        return await handle_customer_message(
            session_id=payload.session_id,
            message=payload.message,
            assistant_id=payload.assistant_id,
            response_language=payload.response_language,
            context=payload.context.model_dump() if payload.context else None,
            channel="chat",
        )
    except ConversationError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


_tts_cache: dict = {}


async def _gemini_tts_wav(text: str) -> bytes:
    """Bangla speech from Gemini TTS when the local model is not installed. Small cache for greetings."""
    from .services.speech import speech_service, pcm16_to_wav, OUTPUT_SAMPLE_RATE, speakable_text, split_sentences
    import asyncio
    if text in _tts_cache:
        return _tts_cache[text]
    # Long answers: synthesize ~500-character parts in parallel, then join them in order.
    parts, cur = [], ""
    for sentence in split_sentences(speakable_text(text) or text):
        if cur and len(cur) + len(sentence) > 500:
            parts.append(cur)
            cur = ""
        cur = f"{cur} {sentence}".strip()
    if cur:
        parts.append(cur)
    gate = asyncio.Semaphore(4)

    async def one(part: str) -> bytes:
        async with gate:
            return b"".join([chunk async for chunk in speech_service.synthesize_stream(part)])

    pcm = b"".join(await asyncio.gather(*(one(p) for p in parts)))
    wav = pcm16_to_wav(pcm, OUTPUT_SAMPLE_RATE)
    if len(text) <= 200:
        if len(_tts_cache) > 50:
            _tts_cache.clear()
        _tts_cache[text] = wav
    return wav


@app.post("/api/v1/tts", response_class=Response)
async def synthesize_bangla_speech(payload: SpeechRequest, request: Request):
    rate_limiter.check(request, "tts", settings.RATE_LIMIT_TTS_PER_MIN)
    # Gemini TTS first (fast, gemini-3.8-flash-lite-tts); local Chatterbox model as fallback.
    engine = "gemini"
    try:
        audio = await _gemini_tts_wav(payload.text)
    except Exception as gemini_exc:
        engine = "local"
        logger.warning("Gemini TTS failed, using local model: %s", gemini_exc)
        try:
            audio = await run_in_threadpool(bangla_tts_service.synthesize, payload.text)
        except TTSBusyError as exc:
            raise HTTPException(status_code=429, detail=str(exc), headers={"Retry-After": "30"}) from exc
        except TTSUnavailableError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
    return Response(
        content=audio,
        media_type="audio/wav",
        headers={"Cache-Control": "no-store", "X-TTS-Engine": engine,
                 "Access-Control-Expose-Headers": "X-TTS-Engine"}
    )


@app.post("/api/v1/orders/lookup", response_model=OrderLookupResponse)
async def lookup_order(payload: OrderLookupRequest, request: Request):
    """Order details require the phone number used at checkout."""
    rate_limiter.check(request, "orders", settings.RATE_LIMIT_ORDER_PER_MIN)
    order_id = tools.extract_order_id(payload.order_id) or payload.order_id.strip().upper()
    if not tools.verify_order_owner(order_id, payload.phone):
        # Same answer for unknown orders and wrong phones, so order IDs cannot be enumerated.
        raise HTTPException(status_code=404, detail="No order matches that order number and phone number.")
    res = tools.lookup_order(order_id)
    details = {k: v for k, v in res["details"].items() if k != "customer_phone"}
    return OrderLookupResponse(
        found=True,
        order_id=res["order_id"],
        status=res["status"],
        details=details,
        message=res["message"]
    )


@app.get("/api/v1/orders/{order_id}")
async def get_order_details_removed(order_id: str):
    raise HTTPException(
        status_code=410,
        detail="Unauthenticated order lookup was removed. POST /api/v1/orders/lookup with order_id and phone."
    )


@app.post("/api/v1/handoff", response_model=HandoffResponse)
async def create_handoff(payload: HandoffRequest, request: Request):
    rate_limiter.check(request, "chat", settings.RATE_LIMIT_CHAT_PER_MIN)
    transcript = await run_in_threadpool(db.get_session_history, payload.session_id, 20)
    res = await run_in_threadpool(
        tools.trigger_human_handoff,
        session_id=payload.session_id,
        issue_summary=mask_pii(payload.issue_summary),
        reason=payload.reason,
        sentiment=payload.sentiment,
        customer_name=payload.customer_name,
        customer_contact=payload.customer_contact,
        transcript=transcript,
    )
    return HandoffResponse(
        success=True,
        ticket_id=res["ticket_id"],
        message=res["message"],
        queue_status=res["status"]
    )


# ------------------------------------------------------------------ agent console API
# Identity comes from the agent's session (agent_auth.require_agent). The optional "agent" field in
# request bodies is ignored for signed-in agents and only names the caller of the legacy shared key.

def _actor(request: Request, payload=None, min_role: str = "agent") -> dict:
    return require_agent(request, min_role, getattr(payload, "agent", None))


def _name(actor: dict) -> str:
    return actor["display_name"]


def _is_supervisor(actor: dict) -> bool:
    return ROLE_RANK.get(actor["role"], 0) >= ROLE_RANK["supervisor"]


class BulkResolve(_BaseModel):
    agent: Optional[str] = _Field(None, min_length=1, max_length=60)
    older_than_hours: float = _Field(24, ge=0, le=24 * 365)
    note: Optional[str] = _Field(None, max_length=200)
    dry_run: bool = False


@app.get("/api/v1/admin/handoffs", response_model=List[HandoffRecord])
async def list_handoffs(request: Request, status: Optional[str] = None, limit: int = 50, mine: bool = False):
    """Queue. Open tickets carry routed_to (the suggested agent). mine=true: routed to or claimed by me."""
    actor = _actor(request)
    await run_in_threadpool(reroute_open_tickets)
    rows = await run_in_threadpool(db.list_handoffs, status, max(1, min(limit, 200)))
    if mine:
        rows = [r for r in rows if _name(actor) in (r.get("routed_to"), r.get("assigned_agent"))]
    return rows


@app.get("/api/v1/admin/handoffs/{ticket_id}", response_model=TicketDetail)
async def get_handoff(ticket_id: str, request: Request):
    """Ticket plus the live message thread for the agent console."""
    _actor(request)
    record = await run_in_threadpool(db.get_handoff, ticket_id)
    if not record:
        raise HTTPException(status_code=404, detail="Ticket not found")
    record["messages"] = await run_in_threadpool(db.get_messages, record["session_id"])
    record["cases"] = await run_in_threadpool(lambda: db.list_cases(session_id=record["session_id"], status="all"))
    record["recordings"] = await run_in_threadpool(db.recordings_for_ticket, ticket_id)
    return record


def _require_ticket(ticket_id: str):
    ticket = db.get_handoff(ticket_id)
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    return ticket


@app.post("/api/v1/admin/handoffs/{ticket_id}/claim", response_model=HandoffRecord)
async def claim_handoff(ticket_id: str, request: Request, payload: Optional[AgentAction] = None):
    actor = _actor(request, payload)
    agent = _name(actor)
    outcome, ticket = await run_in_threadpool(db.claim_handoff, ticket_id, agent)
    if outcome == "missing":
        raise HTTPException(status_code=404, detail="Ticket not found")
    if outcome == "taken":
        raise HTTPException(status_code=409, detail=f"Ticket already claimed by {ticket['assigned_agent']}")
    if outcome == "closed":
        raise HTTPException(status_code=409, detail="Ticket is already resolved")
    if outcome == "claimed":
        await run_in_threadpool(
            db.save_message, ticket["session_id"], "system",
            f"{agent} from our support team has joined the chat.", None, agent,
        )
        logger.info("ticket %s claimed by %s", ticket_id, agent)
    return ticket


@app.post("/api/v1/admin/handoffs/{ticket_id}/reply", response_model=LiveMessage)
async def agent_reply(ticket_id: str, payload: AgentReply, request: Request):
    agent = _name(_actor(request, payload))
    ticket = await run_in_threadpool(_require_ticket, ticket_id)
    if ticket["status"] != "claimed":
        raise HTTPException(status_code=409, detail="Claim the ticket before replying")
    if ticket["assigned_agent"] != agent:
        raise HTTPException(status_code=403, detail=f"Ticket is assigned to {ticket['assigned_agent']}")
    message_id = await run_in_threadpool(
        db.save_message, ticket["session_id"], "agent", payload.message.strip(), None, agent,
    )
    return LiveMessage(id=message_id, role="agent", author=agent, content=payload.message.strip())


@app.post("/api/v1/admin/handoffs/bulk-resolve")
async def bulk_resolve(request: Request, payload: BulkResolve):
    """Supervisor clean-up: resolve every waiting chat older than N hours (old and test chats).
    dry_run=true only counts. Claimed chats are never touched."""
    actor = _actor(request, payload, "supervisor")
    agent = _name(actor)
    rows = await run_in_threadpool(db.list_handoffs, "open", 1000)
    now = datetime.now(timezone.utc)

    def age_hours(t):
        if t.get("wait_seconds") is not None:
            return t["wait_seconds"] / 3600
        try:
            c = datetime.strptime(str(t["created_at"])[:19].replace("T", " "), "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc)
            return (now - c).total_seconds() / 3600
        except (KeyError, ValueError):
            return 0
    picked = [t for t in rows if t["status"] == "open" and age_hours(t) >= payload.older_than_hours]
    if payload.dry_run:
        return {"count": len(picked), "ticket_ids": [t["ticket_id"] for t in picked][:50]}
    done = []
    for t in picked:
        await run_in_threadpool(db.resolve_handoff, t["ticket_id"], payload.note or f"Bulk resolved by {agent}")
        await run_in_threadpool(
            db.save_message, t["session_id"], "system",
            "This conversation has been closed. Our AI assistant is available again if you need anything else.",
            None, agent)
        done.append(t["ticket_id"])
    logger.info("bulk resolve by %s: %s chats older than %sh", agent, len(done), payload.older_than_hours)
    return {"count": len(done), "ticket_ids": done[:50]}


@app.post("/api/v1/admin/handoffs/{ticket_id}/resolve", response_model=HandoffRecord)
async def resolve_handoff(ticket_id: str, request: Request, payload: Optional[ResolveRequest] = None):
    payload = payload or ResolveRequest()
    actor = _actor(request, payload)
    agent = _name(actor)
    ticket = await run_in_threadpool(_require_ticket, ticket_id)
    if ticket["status"] == "resolved":
        raise HTTPException(status_code=409, detail="Ticket is already resolved")
    if ticket["status"] == "claimed" and ticket["assigned_agent"] != agent and not _is_supervisor(actor):
        raise HTTPException(status_code=403, detail=f"Ticket is assigned to {ticket['assigned_agent']}")
    if payload.message and payload.message.strip():
        await run_in_threadpool(
            db.save_message, ticket["session_id"], "agent", payload.message.strip(), None, agent,
        )
    resolved = await run_in_threadpool(db.resolve_handoff, ticket_id, payload.note)
    # Handback: the AI assistant resumes and the widget asks for a satisfaction rating.
    await run_in_threadpool(
        db.save_message, ticket["session_id"], "system",
        "This conversation has been resolved. Our AI assistant is available again if you need anything else.",
        None, agent,
    )
    logger.info("ticket %s resolved by %s", ticket_id, agent)
    return resolved


@app.post("/api/v1/admin/handoffs/{ticket_id}/reassign", response_model=HandoffRecord)
async def reassign_handoff(ticket_id: str, payload: ReassignRequest, request: Request):
    """Supervisor: move a live chat to another agent, or back to the queue (to_agent_id null)."""
    actor = _actor(request, None, "supervisor")
    ticket = await run_in_threadpool(_require_ticket, ticket_id)
    if ticket["status"] != "claimed":
        raise HTTPException(status_code=409, detail="Only a chat in progress can be reassigned")
    target_name = None
    if payload.to_agent_id:
        target = await run_in_threadpool(db.get_agent, payload.to_agent_id)
        if not target or not target["active"]:
            raise HTTPException(status_code=404, detail="Agent not found")
        target_name = target["display_name"]
    updated = await run_in_threadpool(db.reassign_handoff, ticket_id, target_name)
    note = (f"{target_name} from our support team has taken over the chat." if target_name
            else "You are being connected to another support agent. Please hold on.")
    await run_in_threadpool(db.save_message, ticket["session_id"], "system", note, None, _name(actor))
    logger.info("ticket %s reassigned by %s to %s", ticket_id, _name(actor), target_name or "queue")
    return updated


@app.post("/api/v1/admin/handoffs/{ticket_id}/suggest")
async def suggest_reply(ticket_id: str, request: Request):
    """AI-drafted reply for the agent to review. Never sent to the customer automatically."""
    _actor(request)
    ticket = await run_in_threadpool(_require_ticket, ticket_id)
    return await llm_service.suggest_agent_reply(ticket["session_id"])


@app.get("/api/v1/admin/stats")
async def support_stats(request: Request):
    _actor(request)
    stats = await run_in_threadpool(db.stats)
    agents = await run_in_threadpool(db.available_agents, settings.AGENT_ONLINE_SECONDS)
    stats["agents_online"] = len(agents)
    return stats


@app.get("/api/v1/admin/cases")
async def list_cases(request: Request, status: Optional[str] = "active", kind: Optional[str] = None, limit: int = 100):
    """Actions the AI took: callbacks and pickups to fulfil, completed cancellations."""
    _actor(request)
    return await run_in_threadpool(lambda: db.list_cases(status=status, kind=kind, limit=max(1, min(limit, 500))))


@app.post("/api/v1/admin/cases/{case_id}/complete")
async def complete_case(case_id: str, request: Request, payload: Optional[ResolveRequest] = None):
    payload = payload or ResolveRequest()
    agent = _name(_actor(request, payload))
    case = await run_in_threadpool(db.get_case, case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    if case["status"] not in ("open", "scheduled"):
        raise HTTPException(status_code=409, detail=f"Case is already {case['status']}")
    return await run_in_threadpool(db.complete_case, case_id, agent, payload.note)


@app.get("/api/v1/admin/sms")
async def sms_outbox(request: Request, limit: int = 50):
    _actor(request, None, "supervisor")
    rows = await run_in_threadpool(db.list_sms, max(1, min(limit, 200)))
    return [{**r, "to_number": mask_pii(r["to_number"])} for r in rows]


@app.post("/api/v1/admin/demo/reset-orders")
async def reset_demo_orders(request: Request):
    """Restore the demo orders (for repeat demos after cancellations and returns)."""
    _actor(request, None, "admin")
    await run_in_threadpool(tools.reset_demo_orders)
    return {"reset": True}


@app.get("/api/v1/sessions/{session_id}/updates", response_model=SessionUpdates)
async def session_updates(session_id: str, request: Request, after: int = 0):
    """Widget polling endpoint: live agent messages and handoff state for one conversation.

    Only agent and system messages are returned, so the widget never re-renders its own history.
    The session ID is an unguessable per-browser value, which is the same trust model as /chat.
    """
    rate_limiter.check(request, "updates", settings.RATE_LIMIT_UPDATES_PER_MIN)
    if not 8 <= len(session_id) <= 128:
        raise HTTPException(status_code=422, detail="Invalid session id")
    messages = await run_in_threadpool(db.get_messages, session_id, max(0, after), ("agent", "system"), 100)
    ticket = await run_in_threadpool(db.get_latest_handoff, session_id)
    last_id = await run_in_threadpool(db.max_message_id, session_id)

    mode, csat_requested = "ai", False
    if ticket and ticket["status"] == "claimed":
        mode = "human"
    elif ticket and ticket["status"] == "open":
        mode = "waiting"
    elif ticket and ticket["status"] == "resolved":
        csat_requested = True
    return SessionUpdates(
        mode=mode,
        ticket_id=ticket["ticket_id"] if ticket else None,
        ticket_status=ticket["status"] if ticket else None,
        agent=ticket.get("assigned_agent") if ticket else None,
        csat_requested=csat_requested,
        last_id=last_id,
        messages=messages,
        video=await run_in_threadpool(video_state_for_session, session_id),
    )


@app.post("/api/v1/feedback")
async def submit_feedback(payload: FeedbackRequest, request: Request):
    rate_limiter.check(request, "chat", settings.RATE_LIMIT_CHAT_PER_MIN)
    if payload.ticket_id:
        ticket = await run_in_threadpool(db.get_handoff, payload.ticket_id)
        if not ticket or ticket["session_id"] != payload.session_id:
            raise HTTPException(status_code=404, detail="Ticket not found for this session")
    elif payload.message_index:
        # Thumbs on an AI answer: message_index is the message id, and it must be an assistant
        # message from this same session, so nobody can rate other customers' conversations.
        role = await run_in_threadpool(db.message_role, payload.session_id, payload.message_index)
        if role != "assistant":
            raise HTTPException(status_code=404, detail="Message not found for this session")
    await run_in_threadpool(
        db.save_feedback,
        session_id=payload.session_id,
        message_index=payload.message_index,
        rating=payload.rating,
        comment=payload.comment,
        ticket_id=payload.ticket_id,
    )
    return {"status": "ok", "message": "Feedback recorded"}
