import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../api.dart';

class ChapterScreen extends StatefulWidget {
  final String chapterId;
  final String title;
  const ChapterScreen({super.key, required this.chapterId, required this.title});
  @override
  State<ChapterScreen> createState() => _ChapterScreenState();
}

class _ChapterScreenState extends State<ChapterScreen> {
  List comments = [];
  final ctrl = TextEditingController();

  @override
  void initState() { super.initState(); _load(); }

  Future<void> _load() async {
    final j = await Api.get('/api/chapters/${widget.chapterId}/comments');
    setState(() => comments = j['comments']);
  }

  Future<void> _post() async {
    if (ctrl.text.trim().isEmpty) return;
    try {
      await Api.post('/api/chapters/${widget.chapterId}/comments', {'body': ctrl.text});
      ctrl.clear();
      _load();
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final loggedIn = Supabase.instance.client.auth.currentUser != null;
    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: Column(children: [
        Expanded(
          child: ListView(padding: const EdgeInsets.all(16), children: [
            Center(child: QrImageView(data: '$apiBase/q/c/${widget.chapterId}', size: 140)),
            const Center(child: Text('Chapter QR • scan to join discussion', style: TextStyle(fontSize: 12, color: Colors.grey))),
            const Divider(),
            ...comments.map((c) => ListTile(
                  contentPadding: EdgeInsets.only(left: c['parent_id'] == null ? 0 : 24),
                  title: Text(c['body']),
                  subtitle: Text(c['profiles']?['full_name'] ?? 'Reader'),
                )),
          ]),
        ),
        if (loggedIn)
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(8),
              child: Row(children: [
                Expanded(child: TextField(controller: ctrl, decoration: const InputDecoration(hintText: 'Write a comment…', border: OutlineInputBorder()))),
                IconButton(icon: const Icon(Icons.send), onPressed: _post),
              ]),
            ),
          ),
      ]),
    );
  }
}
