import 'dart:convert';
import 'dart:js_interop';

import 'package:flutter/widgets.dart';
import 'package:web/web.dart' as web;
import 'dart:ui_web' as ui_web;

import 'scene_view_base.dart';

const _viewType = 'flora-scene-3d';
bool _registered = false;
FloraSceneReadyHandler? _pendingReady;
FloraSceneMessageHandler? _pendingMessage;

class _IframeSceneController implements FloraSceneController {
  _IframeSceneController(this._frame);
  final web.HTMLIFrameElement _frame;

  void _post(JSObject payload) {
    _frame.contentWindow?.postMessage(payload, '*'.toJS);
  }

  @override
  void setData(String json) =>
      _post({'floraSetData': jsonDecode(json)}.jsify() as JSObject);

  @override
  void setSim(String json) =>
      _post({'floraSim': jsonDecode(json)}.jsify() as JSObject);

  @override
  void setView(String view) =>
      _post({'floraSetView': view}.jsify() as JSObject);

  @override
  void toast(String text) =>
      _post({'floraToast': text}.jsify() as JSObject);

  @override
  void lab() => _post({'floraLab': true}.jsify() as JSObject);
}

Widget buildFloraScene({
  required FloraSceneMessageHandler onMessage,
  required FloraSceneReadyHandler onReady,
}) {
  if (!_registered) {
    _registered = true;
    ui_web.platformViewRegistry.registerViewFactory(_viewType, (int viewId) {
      final frame = web.HTMLIFrameElement()
        ..src = 'assets/3d/index.html'
        ..style.border = '0'
        ..style.width = '100%'
        ..style.height = '100%';
      frame.addEventListener(
        'load',
        (web.Event _) {
          _pendingReady?.call(_IframeSceneController(frame));
        }.toJS,
      );
      return frame;
    });
    web.window.addEventListener(
      'message',
      (web.Event e) {
        final data = (e as web.MessageEvent).data.dartify();
        if (data is Map && data['floraEvent'] != null) {
          _pendingMessage?.call(jsonEncode(data['floraEvent']));
        }
      }.toJS,
    );
  }
  _pendingReady = onReady;
  _pendingMessage = onMessage;
  return const HtmlElementView(viewType: _viewType);
}
