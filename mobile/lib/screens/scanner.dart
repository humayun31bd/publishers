import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'book_detail.dart';
import 'chapter.dart';

/// Scans ARGG QR codes: /q/b/{bookId} opens the book, /q/c/{chapterId} opens chapter comments.
class ScannerScreen extends StatefulWidget {
  const ScannerScreen({super.key});
  @override
  State<ScannerScreen> createState() => _ScannerScreenState();
}

class _ScannerScreenState extends State<ScannerScreen> {
  bool handled = false;
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Scan book / chapter QR')),
      body: MobileScanner(onDetect: (cap) {
        if (handled) return;
        final raw = cap.barcodes.firstOrNull?.rawValue;
        final m = raw == null ? null : RegExp(r'/q/([bc])/([0-9a-f-]{36})').firstMatch(raw);
        if (m == null) return;
        handled = true;
        final screen = m.group(1) == 'b' ? BookDetailScreen(idOrSlug: m.group(2)!) : ChapterScreen(chapterId: m.group(2)!, title: 'Chapter');
        Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => screen));
      }),
    );
  }
}
