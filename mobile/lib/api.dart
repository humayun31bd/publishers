import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

const apiBase = String.fromEnvironment('API_BASE', defaultValue: 'http://10.0.2.2:3010');

class ApiException implements Exception {
  final int status;
  final String message;
  ApiException(this.status, this.message);
  @override
  String toString() => message;
}

/// Session held in memory + SharedPreferences. Token is the API's signed session (Bearer).
class Session extends ChangeNotifier {
  static final Session I = Session._();
  Session._();
  String? token;
  Map<String, dynamic>? user;
  bool get loggedIn => token != null;

  Future<void> load() async {
    final p = await SharedPreferences.getInstance();
    token = p.getString('token');
    final u = p.getString('user');
    user = u == null ? null : jsonDecode(u);
  }

  Future<void> set(String t, Map<String, dynamic> u) async {
    token = t;
    user = u;
    final p = await SharedPreferences.getInstance();
    await p.setString('token', t);
    await p.setString('user', jsonEncode(u));
    notifyListeners();
  }

  Future<void> clear() async {
    token = null;
    user = null;
    final p = await SharedPreferences.getInstance();
    await p.remove('token');
    await p.remove('user');
    notifyListeners();
  }
}

class Api {
  static Map<String, String> _headers([Map<String, String>? extra]) => {
        'content-type': 'application/json',
        if (Session.I.token != null) 'authorization': 'Bearer ${Session.I.token}',
        ...?extra,
      };

  static Future<dynamic> get(String path, {Map<String, String>? headers}) async =>
      _decode(await http.get(Uri.parse('$apiBase$path'), headers: _headers(headers)));

  static Future<dynamic> post(String path, [Object? body]) async =>
      _decode(await http.post(Uri.parse('$apiBase$path'), headers: _headers(), body: body == null ? null : jsonEncode(body)));

  static Future<dynamic> delete(String path) async => _decode(await http.delete(Uri.parse('$apiBase$path'), headers: _headers()));

  static dynamic _decode(http.Response r) {
    final j = r.body.isEmpty ? {} : jsonDecode(r.body);
    if (r.statusCode == 401 && Session.I.loggedIn) Session.I.clear();
    if (r.statusCode >= 400) throw ApiException(r.statusCode, (j is Map ? j['error'] : null) ?? 'Error ${r.statusCode}');
    return j;
  }

  static Future<void> login(String email, String password, {bool signup = false, String? name}) async {
    final j = await post('/api/auth/${signup ? 'signup' : 'login'}', {'email': email, 'password': password, if (name != null) 'full_name': name});
    await Session.I.set(j['token'], Map<String, dynamic>.from(j['user']));
  }
}

String bdt(num minor) => minor == 0 ? 'Free' : '৳${(minor / 100).toStringAsFixed(0)}';
