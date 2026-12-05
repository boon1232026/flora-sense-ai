import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';

import '../models/dashboard_snapshot.dart';
import '../services/api_client.dart';
import '../widgets/simulation/scene_view.dart';

/// 3D digital twin of the physical demo kit (docs/DEMO_HARDWARE_SETUP.md).
/// The scene in assets/3d/ (three.js, vendored offline) owns ALL interaction
/// UI — view presets, sim sliders, part cards, live chips — so nothing in
/// Flutter overlays the platform view (hit-testing is unreliable there).
/// This screen polls the backend and forwards state; the scene posts back
/// pump intents which are executed through the backend's safety path.
class SimulationScreen extends StatefulWidget {
  const SimulationScreen({super.key, required this.api, this.startInLab = false});

  final FloraApiClient api;

  /// When true the scene opens straight into Leaf Lab microscope mode —
  /// used by the "Leaf Lab" sidebar destination.
  final bool startInLab;

  @override
  State<SimulationScreen> createState() => _SimulationScreenState();
}

class _SimulationScreenState extends State<SimulationScreen> {
  FloraSceneController? _scene;
  Timer? _timer;
  bool _pumping = false;
  String _deviceId = '';
  String _plantId = '';
  DashboardSnapshot? _latest;

  @override
  void initState() {
    super.initState();
    _resolveTarget();
    _timer = Timer.periodic(const Duration(seconds: 3), (_) => _poll());
    _poll();
  }

  Future<void> _resolveTarget() async {
    try {
      final devices = await widget.api.fetchDevices();
      final plants = await widget.api.fetchPlants();
      if (!mounted) return;
      setState(() {
        _deviceId = devices.isEmpty ? '' : devices.first.id;
        _plantId = plants.isEmpty
            ? ''
            : (plants.firstWhere(
                (p) => p.deviceId == _deviceId,
                orElse: () => plants.first,
              )).id;
      });
    } catch (_) {}
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _poll() async {
    try {
      final d = await widget.api.fetchDashboard();
      if (!mounted) return;
      setState(() => _latest = d);
      _pushSnapshot();
    } catch (_) {
      // Backend offline — keep last frame; scene keeps its previous state.
    }
  }

  void _pushSnapshot() {
    final d = _latest;
    if (_scene == null || d == null) return;
    _scene?.setData(jsonEncode({
      'soil': d.latest.soilMoisture,
      'airT': d.latest.airTemperature,
      'humidity': d.latest.airHumidity,
      'leafT': d.latest.leafTemperature,
      'pump': d.pumpState.toLowerCase() == 'running',
      'pumpState': d.pumpState,
      'online': d.devicesOnline > 0,
      'health': d.imageMetricsValid
          ? d.greenRatio.clamp(0.0, 1.0)
          : (1 - d.riskScore / 100).clamp(0.0, 1.0),
    }));
  }

  void _onSceneMessage(String message) {
    try {
      final m = jsonDecode(message) as Map<String, dynamic>;
      if (m['type'] == 'pump') _sendPump(m['action'] as String);
    } catch (_) {}
  }

  Future<void> _sendPump(String action) async {
    final d = _latest;
    if (d == null) {
      _scene?.toast('เชื่อมต่อ backend ไม่ได้ — ไม่ได้ส่งคำสั่ง');
      return;
    }
    if (d.mode.toUpperCase() == 'TEST') {
      _scene?.toast('TEST MODE: ระบบปั๊มถูกปิดเพื่อความปลอดภัย');
      return;
    }
    if (_deviceId.isEmpty || _plantId.isEmpty) {
      _scene?.toast('ไม่พบอุปกรณ์หรือพืชที่ผูกกับอุปกรณ์');
      return;
    }
    if (d.devicesOnline == 0) {
      _scene?.toast('อุปกรณ์ออฟไลน์: ยังไม่ส่งคำสั่งปั๊ม');
      return;
    }
    if (_pumping) return;
    setState(() => _pumping = true);
    try {
      final result = await widget.api.requestPumpCommand(
        deviceId: _deviceId,
        plantId: _plantId,
        action: action,
        durationSeconds: action == 'start' ? 15 : 0,
      );
      _scene?.toast(result);
      _poll();
    } catch (e) {
      _scene?.toast('สั่งปั๊มไม่สำเร็จ: $e');
    } finally {
      if (mounted) setState(() => _pumping = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFEEF3EC),
      body: SafeArea(
        child: buildFloraScene(
          onMessage: _onSceneMessage,
          onReady: (scene) {
            _scene = scene;
            _pushSnapshot();
            if (widget.startInLab) scene.lab();
          },
        ),
      ),
    );
  }
}
