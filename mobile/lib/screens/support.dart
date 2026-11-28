import 'package:flutter/material.dart';
import '../api.dart';

class SupportScreen extends StatefulWidget {
  const SupportScreen({super.key});
  @override
  State<SupportScreen> createState() => _SupportScreenState();
}

class _SupportScreenState extends State<SupportScreen> {
  final msgs = <Map<String, String>>[];
  final ctrl = TextEditingController();
  String? ticket;
  bool busy = false;

  Future<void> send() async {
    if (ctrl.text.trim().isEmpty) return;
    setState(() { msgs.add({'role': 'user', 'content': ctrl.text}); busy = true; });
    ctrl.clear();
    try {
      final j = await Api.post('/api/support/chat', {'messages': msgs, if (ticket != null) 'ticket_id': ticket});
      ticket = j['ticket_id'];
      msgs.add({'role': 'assistant', 'content': j['reply'] + (j['escalated'] == true ? '\n\nForwarded to support@arggbd.com' : '')});
    } catch (e) {
      msgs.add({'role': 'assistant', 'content': 'Error: $e. Email support@arggbd.com'});
    }
    setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) => Column(children: [
        Expanded(
          child: ListView(padding: const EdgeInsets.all(12), children: [
            const Card(child: ListTile(leading: Icon(Icons.support_agent), title: Text('AI Support'), subtitle: Text('Human help: support@arggbd.com'))),
            ...msgs.map((m) => Align(
                  alignment: m['role'] == 'user' ? Alignment.centerRight : Alignment.centerLeft,
                  child: Container(
                    margin: const EdgeInsets.symmetric(vertical: 4),
                    padding: const EdgeInsets.all(10),
                    constraints: const BoxConstraints(maxWidth: 300),
                    decoration: BoxDecoration(color: m['role'] == 'user' ? const Color(0x220F5132) : Colors.grey.shade200, borderRadius: BorderRadius.circular(10)),
                    child: Text(m['content']!),
                  ),
                )),
            if (busy) const Padding(padding: EdgeInsets.all(8), child: Text('Typing...')),
          ]),
        ),
        Padding(
          padding: const EdgeInsets.all(8),
          child: Row(children: [
            Expanded(child: TextField(controller: ctrl, decoration: const InputDecoration(hintText: 'Ask anything...', border: OutlineInputBorder()))),
            IconButton(icon: const Icon(Icons.send), onPressed: busy ? null : send),
          ]),
        ),
      ]);
}
