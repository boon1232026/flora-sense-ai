import 'dart:convert';

import 'package:flutter/widgets.dart';
import 'package:webview_flutter/webview_flutter.dart';

import 'scene_view_base.dart';

class _WebViewSceneController implements FloraSceneController {
  _WebViewSceneController(this._wv);
  final WebViewController _wv;

  @override
  void setData(String json) => _wv.runJavaScript('window.floraSetData($json)');

  @override
  void setSim(String json) => _wv.runJavaScript('window.floraSim($json)');

  @override
  void setView(String view) => _wv.runJavaScript("window.floraSetView('$view')");

  @override
  void toast(String text) =>
      _wv.runJavaScript('window.floraToast(${jsonEncode(text)})');

  @override
  void lab() => _wv.runJavaScript('window.__floraLab && window.__floraLab.enter()');
}

Widget buildFloraScene({
  required FloraSceneMessageHandler onMessage,
  required FloraSceneReadyHandler onReady,
}) {
  final wv = WebViewController();
  wv
    ..setJavaScriptMode(JavaScriptMode.unrestricted)
    ..setBackgroundColor(const Color(0xFFEEF3EC))
    ..addJavaScriptChannel(
      'FloraChannel',
      onMessageReceived: (msg) => onMessage(msg.message),
    )
    ..setNavigationDelegate(
      NavigationDelegate(
        onPageFinished: (_) => onReady(_WebViewSceneController(wv)),
      ),
    )
    ..loadFlutterAsset('assets/3d/index.html');
  return WebViewWidget(controller: wv);
}
