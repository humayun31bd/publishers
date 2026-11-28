import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final email = TextEditingController();
  final pass = TextEditingController();
  bool signup = false;
  String? msg;

  Future<void> submit() async {
    final auth = Supabase.instance.client.auth;
    try {
      if (signup) {
        await auth.signUp(email: email.text.trim(), password: pass.text);
        setState(() => msg = 'Check your email to confirm, then log in.');
      } else {
        await auth.signInWithPassword(email: email.text.trim(), password: pass.text);
        if (mounted) Navigator.pop(context);
      }
    } on AuthException catch (e) {
      setState(() => msg = e.message);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(signup ? 'Create account' : 'Login')),
        body: ListView(padding: const EdgeInsets.all(24), children: [
          TextField(controller: email, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Email')),
          TextField(controller: pass, obscureText: true, decoration: const InputDecoration(labelText: 'Password')),
          const SizedBox(height: 16),
          FilledButton(onPressed: submit, child: Text(signup ? 'Sign up' : 'Login')),
          TextButton(onPressed: () => setState(() => signup = !signup), child: Text(signup ? 'Have an account? Login' : 'New here? Sign up')),
          if (msg != null) Text(msg!),
        ]),
      );
}
