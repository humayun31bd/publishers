import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:url_launcher/url_launcher.dart';
import '../api.dart';

class CartScreen extends StatefulWidget {
  const CartScreen({super.key});
  @override
  State<CartScreen> createState() => _CartScreenState();
}

class _CartScreenState extends State<CartScreen> {
  Map? data;
  String? err;

  @override
  void initState() { super.initState(); _load(); }

  Future<void> _load() async {
    if (Supabase.instance.client.auth.currentUser == null) return;
    try { final j = await Api.get('/api/cart'); setState(() => data = j); } catch (e) { setState(() => err = '$e'); }
  }

  Future<void> _checkout() async {
    try {
      final j = await Api.post('/api/checkout');
      await launchUrl(Uri.parse(j['redirect']), mode: LaunchMode.externalApplication);
    } catch (e) { setState(() => err = '$e'); }
  }

  @override
  Widget build(BuildContext context) {
    if (Supabase.instance.client.auth.currentUser == null) return const Center(child: Text('Login to use the cart'));
    if (data == null) return Center(child: err != null ? Text(err!) : const CircularProgressIndicator());
    final items = data!['items'] as List;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(padding: const EdgeInsets.all(16), children: [
        if (err != null) Text(err!, style: const TextStyle(color: Colors.red)),
        if (items.isEmpty) const Padding(padding: EdgeInsets.all(32), child: Center(child: Text('Cart is empty'))),
        ...items.map((i) => ListTile(
              title: Text(i['books']['title']),
              subtitle: Text(i['books']['authors']?['pen_name'] ?? ''),
              trailing: Row(mainAxisSize: MainAxisSize.min, children: [
                Text(bdt(i['books']['price_minor'])),
                IconButton(icon: const Icon(Icons.close), onPressed: () async { await Api.delete('/api/cart?book_id=${i['book_id']}'); _load(); }),
              ]),
            )),
        if (items.isNotEmpty) ...[
          const Divider(),
          ListTile(title: const Text('Total'), trailing: Text(bdt(data!['total_minor']), style: Theme.of(context).textTheme.titleLarge)),
          FilledButton(onPressed: _checkout, child: const Text('Pay with bKash / Nagad / Card')),
          const SizedBox(height: 8),
          const Text('Secure payment by SSLCommerz. Pull to refresh after paying.', style: TextStyle(fontSize: 12, color: Colors.grey)),
        ],
      ]),
    );
  }
}
