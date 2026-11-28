import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:supabase_flutter/supabase_flutter.dart';

const apiBase = String.fromEnvironment('API_BASE', defaultValue: 'http://10.0.2.2:3010');

class ApiException implements Exception {
  final int status;
  final String message;
  ApiException(this.status, this.message);
  @override
  String toString() => message;
}

/// Thin client over the Next.js API. Sends Supabase JWT as Bearer token.
class Api {
  static Map<String, String> _headers([Map<String, String>? extra]) {
    final token = Supabase.instance.client.auth.currentSession?.accessToken;
    return {
      'content-type': 'application/json',
      if (token != null) 'authorization': 'Bearer $token',
      ...?extra,
    };
  }

  static Future<dynamic> get(String path, {Map<String, String>? headers}) async {
    final r = await http.get(Uri.parse('$apiBase$path'), headers: _headers(headers));
    return _decode(r);
  }

  static Future<dynamic> post(String path, [Object? body]) async {
    final r = await http.post(Uri.parse('$apiBase$path'), headers: _headers(), body: body == null ? null : jsonEncode(body));
    return _decode(r);
  }

  static Future<dynamic> delete(String path) async {
    final r = await http.delete(Uri.parse('$apiBase$path'), headers: _headers());
    return _decode(r);
  }

  static dynamic _decode(http.Response r) {
    final j = r.body.isEmpty ? {} : jsonDecode(r.body);
    if (r.statusCode >= 400) throw ApiException(r.statusCode, (j is Map ? j['error'] : null) ?? 'Error ${r.statusCode}');
    return j;
  }
}

String bdt(num minor) => minor == 0 ? 'Free' : '৳${(minor / 100).toStringAsFixed(0)}';
