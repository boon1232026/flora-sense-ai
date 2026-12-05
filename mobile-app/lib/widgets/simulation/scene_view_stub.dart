import 'package:flutter/widgets.dart';

import 'scene_view_base.dart';

Widget buildFloraScene({
  required FloraSceneMessageHandler onMessage,
  required FloraSceneReadyHandler onReady,
}) {
  throw UnsupportedError('3D scene is not supported on this platform');
}
