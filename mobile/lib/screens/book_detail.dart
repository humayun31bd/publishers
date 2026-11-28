import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../api.dart';
import 'reader.dart';
import 'chapter.dart';
import 'login.dart';

class BookDetailScreen extends StatefulWidget {
  final String idOrSlug;
  const BookDetailScreen({super.key, required this.idOrSlug});
  @override
  State<BookDetailScreen> createState() => _BookDetailScreenState();
}

class _BookDetailScreenState extends State<BookDetailScreen> {
  late Future<dynamic> f = Api.get('/api/books/${widget.idOrSlug}');

  Future<void> addToCart(String id) async {
    if (Supabase.instance.client.auth.currentUser == null) {
      await Navigator.push(context, MaterialPageRoute(builder: (_) => const LoginScreen()));
      return;
    }
    try {
      await Api.post('/api/cart', {'book_id': id});
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Added to cart')));
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(),
      body: FutureBuilder(
        future: f,
        builder: (_, s) {
          if (s.hasError) return Center(child: Text('${s.error}'));
          if (!s.hasData) return const Center(child: CircularProgressIndicator());
          final b = s.data['book'];
          final toc = s.data['toc'] as List;
          final ok = s.data['access']['ok'] == true;
          return ListView(padding: const EdgeInsets.all(16), children: [
            Text(b['title'], style: Theme.of(context).textTheme.headlineSmall),
            Text(b['authors']?['pen_name'] ?? '', style: const TextStyle(color: Color(0xFF0F5132))),
            const SizedBox(height: 8),
            Text(bdt(b['price_minor']), style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 12),
            Wrap(spacing: 8, children: [
              if (ok || (b['preview_pages'] ?? 0) > 0)
                FilledButton(
                  onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => ReaderScreen(bookId: b['id'], title: b['title'], pageCount: b['page_count'], toc: toc))),
                  child: Text(ok ? 'Read now' : 'Preview'),
                ),
              if (!ok) OutlinedButton(onPressed: () => addToCart(b['id']), child: const Text('Add to cart')),
            ]),
            const SizedBox(height: 12),
            const Row(children: [Icon(Icons.verified, size: 18, color: Color(0xFF0F5132)), SizedBox(width: 6), Text('Digitally signed by ARGG Publications')]),
            const SizedBox(height: 12),
            Text(b['description'] ?? ''),
            const SizedBox(height: 16),
            Center(child: QrImageView(data: '$apiBase/q/b/${b['id']}', size: 160)),
            const Divider(),
            Text('Chapters', style: Theme.of(context).textTheme.titleMedium),
            ...toc.map((c) => ListTile(
                  title: Text('${c['position']}. ${c['title']}'),
                  subtitle: Text('${c['page_count']} pages'),
                  trailing: const Icon(Icons.forum_outlined),
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => ChapterScreen(chapterId: c['id'], title: c['title']))),
                )),
          ]);
        },
      ),
    );
  }
}
