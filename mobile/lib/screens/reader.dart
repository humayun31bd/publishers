import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:screen_protector/screen_protector.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../api.dart';

/// Protected page-flip reader. Screenshots/recording blocked (Android FLAG_SECURE, iOS capture blur).
class ReaderScreen extends StatefulWidget {
  final String bookId;
  final String title;
  final int pageCount;
  final List toc;
  const ReaderScreen({super.key, required this.bookId, required this.title, required this.pageCount, required this.toc});
  @override
  State<ReaderScreen> createState() => _ReaderScreenState();
}

class _ReaderScreenState extends State<ReaderScreen> with SingleTickerProviderStateMixin, WidgetsBindingObserver {
  int page = 0;
  String? token;
  int exp = 0;
  String watermark = 'ARGG';
  final cache = <int, Map>{};
  String? locked;
  bool obscured = false;
  late final AnimationController flip = AnimationController(vsync: this, duration: const Duration(milliseconds: 450));
  int dir = 1;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    ScreenProtector.preventScreenshotOn();
    ScreenProtector.protectDataLeakageWithBlur();
    _load(0);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState s) => setState(() => obscured = s != AppLifecycleState.resumed);

  @override
  void dispose() {
    ScreenProtector.preventScreenshotOff();
    ScreenProtector.protectDataLeakageWithBlurOff();
    WidgetsBinding.instance.removeObserver(this);
    flip.dispose();
    super.dispose();
  }

  Future<void> _session() async {
    if (exp - 30 > DateTime.now().millisecondsSinceEpoch / 1000) return;
    final j = await Api.post('/api/reader/${widget.bookId}/session');
    token = j['token'];
    exp = j['exp'] ?? 0;
    watermark = j['watermark'] ?? 'ARGG';
  }

  Future<void> _load(int n) async {
    if (cache.containsKey(n)) return setState(() { locked = null; });
    try {
      await _session();
      final j = await Api.get('/api/reader/${widget.bookId}/page/$n', headers: {if (token != null) 'x-reader-token': token!});
      cache[n] = j;
      if (cache.length > 6) cache.remove(cache.keys.first);
      setState(() => locked = null);
    } on ApiException catch (e) {
      setState(() => locked = e.status == 402
          ? (Supabase.instance.client.auth.currentUser == null ? 'Login & purchase to continue' : 'Purchase this book to continue')
          : e.message);
    }
  }

  Future<void> go(int d) async {
    final n = page + d;
    if (n < 0 || n >= widget.pageCount || flip.isAnimating) return;
    dir = d;
    await flip.forward(from: 0);
    setState(() => page = n);
    flip.value = 0;
    _load(n);
  }

  @override
  Widget build(BuildContext context) {
    final p = cache[page];
    return Scaffold(
      backgroundColor: const Color(0xFF292524),
      appBar: AppBar(
        title: Text(widget.title, overflow: TextOverflow.ellipsis),
        actions: [
          PopupMenuButton<int>(
            icon: const Icon(Icons.list),
            onSelected: (start) { setState(() => page = start); _load(start); },
            itemBuilder: (_) => widget.toc.map((c) => PopupMenuItem<int>(value: c['page_start'] as int, child: Text(c['title']))).toList(),
          ),
        ],
      ),
      body: GestureDetector(
        onHorizontalDragEnd: (d) { if ((d.primaryVelocity ?? 0).abs() > 150) go(d.primaryVelocity! < 0 ? 1 : -1); },
        onTapUp: (d) => go(d.localPosition.dx > MediaQuery.of(context).size.width / 2 ? 1 : -1),
        child: Center(
          child: AspectRatio(
            aspectRatio: 600 / 860,
            child: AnimatedBuilder(
              animation: flip,
              builder: (_, child) {
                final angle = flip.value * math.pi / 2 * -dir;
                return Transform(
                  alignment: dir > 0 ? Alignment.centerLeft : Alignment.centerRight,
                  transform: Matrix4.identity()..setEntry(3, 2, 0.0015)..rotateY(angle),
                  child: child,
                );
              },
              child: Container(
                margin: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: const Color(0xFFFFFDF7), borderRadius: BorderRadius.circular(4), boxShadow: const [BoxShadow(blurRadius: 20, color: Colors.black54)]),
                child: obscured
                    ? const SizedBox.expand()
                    : Stack(children: [
                        Padding(
                          padding: const EdgeInsets.fromLTRB(24, 28, 24, 36),
                          child: locked != null
                              ? Center(child: Text(locked!, textAlign: TextAlign.center, style: const TextStyle(fontSize: 18)))
                              : p == null
                                  ? const Center(child: CircularProgressIndicator())
                                  : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                      if (p['isChapterStart'] == true)
                                        Padding(padding: const EdgeInsets.only(bottom: 16), child: Text(p['chapterTitle'], style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold, fontFamily: 'serif'))),
                                      Expanded(child: Text(p['text'], style: const TextStyle(fontSize: 16, height: 1.6, fontFamily: 'serif'), overflow: TextOverflow.fade)),
                                    ]),
                        ),
                        IgnorePointer(child: _Watermark(watermark)),
                        Positioned(bottom: 10, left: 0, right: 0, child: Text('${page + 1} / ${widget.pageCount}', textAlign: TextAlign.center, style: const TextStyle(color: Colors.grey, fontSize: 12))),
                      ]),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _Watermark extends StatelessWidget {
  final String text;
  const _Watermark(this.text);
  @override
  Widget build(BuildContext context) => Opacity(
        opacity: 0.07,
        child: Transform.rotate(
          angle: -0.5,
          child: Wrap(spacing: 40, runSpacing: 70, children: List.generate(24, (_) => Text(text, style: const TextStyle(color: Color(0xFF0F5132))))),
        ),
      );
}
