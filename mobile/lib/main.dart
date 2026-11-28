import 'package:flutter/material.dart';
import 'api.dart';
import 'screens/home.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Session.I.load();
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
