/// Bridge used by SimulationScreen to talk to the 3D scene regardless of
/// the platform implementation (WebView on mobile, iframe on web).
abstract class FloraSceneController {
  void setData(String json);
  void setSim(String json);
  void setView(String view);
  void toast(String text);
  void lab();
}

typedef FloraSceneMessageHandler = void Function(String message);
typedef FloraSceneReadyHandler = void Function(FloraSceneController controller);
