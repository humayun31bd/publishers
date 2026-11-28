import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../api.dart';
import 'book_detail.dart';
import 'scanner.dart';
import 'cart.dart';
import 'login.dart';
import 'support.dart';

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});
  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int tab = 0;
  @override
  Widget build(BuildContext context) {
    final pages = [const BooksTab(), const LibraryTab(), const CartScreen(), const SupportScreen()];
    return Scaffold(
      appBar: AppBar(
        title: const Text('ARGG Publications'),
        actions: [
          IconButton(icon: const Icon(Icons.qr_code_scanner), onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ScannerScreen()))),
          IconButton(
            icon: Icon(Supabase.instance.client.auth.currentUser == null ? Icons.login : Icons.logout),
            onPressed: () async {
              if (Supabase.instance.client.auth.currentUser == null) {
                await Navigator.push(context, MaterialPageRoute(builder: (_) => const LoginScreen()));
              } else {
                await Supabase.instance.client.auth.signOut();
              }
              setState(() {});
            },
          ),
        ],
      ),
      body: pages[tab],
      bottomNavigationBar: NavigationBar(
        selectedIndex: tab,
        onDestinationSelected: (i) => setState(() => tab = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.menu_book), label: 'Books'),
          NavigationDestination(icon: Icon(Icons.local_library), label: 'Library'),
          NavigationDestination(icon: Icon(Icons.shopping_cart), label: 'Cart'),
          NavigationDestination(icon: Icon(Icons.support_agent), label: 'Support'),
        ],
      ),
    );
  }
}

class BookGrid extends StatelessWidget {
  final List books;
  const BookGrid(this.books, {super.key});
  @override
  Widget build(BuildContext context) {
    return GridView.builder(
      padding: const EdgeInsets.all(12),
      gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(maxCrossAxisExtent: 180, childAspectRatio: 0.52, crossAxisSpacing: 12, mainAxisSpacing: 12),
      itemCount: books.length,
      itemBuilder: (_, i) {
        final b = books[i];
        return InkWell(
          onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => BookDetailScreen(idOrSlug: b['slug'] ?? b['id']))),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            AspectRatio(
              aspectRatio: 2 / 3,
              child: ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: b['cover_url'] != null
                    ? Image.network(b['cover_url'], fit: BoxFit.cover)
                    : Container(color: const Color(0xFF0F5132), alignment: Alignment.center, padding: const EdgeInsets.all(8), child: Text(b['title'], style: const TextStyle(color: Colors.white), textAlign: TextAlign.center)),
              ),
            ),
            const SizedBox(height: 4),
            Text(b['title'], maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600)),
            Text(b['authors']?['pen_name'] ?? '', style: const TextStyle(fontSize: 12, color: Colors.grey)),
            if (b['price_minor'] != null) Text(bdt(b['price_minor']), style: const TextStyle(color: Color(0xFF0F5132), fontWeight: FontWeight.bold)),
          ]),
        );
      },
    );
  }
}

class BooksTab extends StatefulWidget {
  const BooksTab({super.key});
  @override
  State<BooksTab> createState() => _BooksTabState();
}

class _BooksTabState extends State<BooksTab> {
  late Future<dynamic> f = Api.get('/api/books');
  @override
  Widget build(BuildContext context) => FutureBuilder(
        future: f,
        builder: (_, s) {
          if (s.hasError) return Center(child: Text('${s.error}'));
          if (!s.hasData) return const Center(child: CircularProgressIndicator());
          return RefreshIndicator(onRefresh: () async => setState(() => f = Api.get('/api/books')), child: BookGrid(s.data['books']));
        },
      );
}

class LibraryTab extends StatelessWidget {
  const LibraryTab({super.key});
  @override
  Widget build(BuildContext context) {
    if (Supabase.instance.client.auth.currentUser == null) return const Center(child: Text('Login to see your library'));
    return FutureBuilder(
      future: Api.get('/api/library'),
      builder: (_, s) {
        if (s.hasError) return Center(child: Text('${s.error}'));
        if (!s.hasData) return const Center(child: CircularProgressIndicator());
        final books = s.data['books'] as List;
        if (books.isEmpty) return const Center(child: Text('No books yet'));
        return BookGrid(books);
      },
    );
  }
}
