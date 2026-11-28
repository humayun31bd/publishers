import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'screens/home.dart';

const supabaseUrl = String.fromEnvironment('SUPABASE_URL', defaultValue: 'https://placeholder.supabase.co');
const supabaseAnon = String.fromEnvironment('SUPABASE_ANON_KEY', defaultValue: 'placeholder');

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Supabase.initialize(url: supabaseUrl, anonKey: supabaseAnon);
  runApp(const ArggApp());
}

class ArggApp extends StatelessWidget {
  const ArggApp({super.key});
  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'ARGG Publications',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(colorSchemeSeed: const Color(0xFF0F5132), useMaterial3: true),
      home: const HomeShell(),
    );
  }
}
