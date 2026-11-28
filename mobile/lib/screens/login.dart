import 'package:flutter/material.dart';
import '../api.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final email = TextEditingController();
  final pass = TextEditingController();
  final name = TextEditingController();
  bool signup = false;
  bool busy = false;
  String? msg;

  Future<void> submit() async {
    setState(() { busy = true; msg = null; });
    try {
      await Api.login(email.text.trim(), pass.text, signup: signup, name: signup && name.text.isNotEmpty ? name.text : null);
      if (mounted) Navigator.pop(context);
    } catch (e) {
      setState(() => msg = '$e');
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(signup ? 'Create account' : 'Login')),
        body: ListView(padding: const EdgeInsets.all(24), children: [
          if (signup) TextField(controller: name, decoration: const InputDecoration(labelText: 'Full name')),
          TextField(controller: email, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Email')),
          TextField(controller: pass, obscureText: true, decoration: const InputDecoration(labelText: 'Password')),
          const SizedBox(height: 16),
          FilledButton(onPressed: busy ? null : submit, child: Text(signup ? 'Sign up' : 'Login')),
          TextButton(onPressed: () => setState(() => signup = !signup), child: Text(signup ? 'Have an account? Login' : 'New here? Sign up')),
          if (msg != null) Text(msg!, style: const TextStyle(color: Colors.red)),
        ]),
      );
}
