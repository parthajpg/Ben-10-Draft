extends Control

@onready var status_label: Label = $VBox/StatusLabel
@onready var ws_label: Label = $VBox/WsLabel
@onready var ping_button: Button = $VBox/PingButton

var _ws := WebSocketPeer.new()
var _clicks: int = 0
var _ws_url: String = "ws://127.0.0.1:8765"
var _last_state: int = -1

func _ready() -> void:
	ping_button.pressed.connect(_on_ping_pressed)
	var err := _ws.connect_to_url(_ws_url)
	if err != OK:
		ws_label.text = "WebSocket: connect_to_url error %d" % err
	else:
		ws_label.text = "WebSocket: Connecting to %s..." % _ws_url

func _process(_delta: float) -> void:
	_ws.poll()
	var state := _ws.get_ready_state()
	if state != _last_state:
		_last_state = state
		match state:
			WebSocketPeer.STATE_CONNECTING:
				ws_label.text = "WebSocket: Connecting..."
			WebSocketPeer.STATE_OPEN:
				ws_label.text = "WebSocket: Connected"
			WebSocketPeer.STATE_CLOSING:
				ws_label.text = "WebSocket: Closing..."
			WebSocketPeer.STATE_CLOSED:
				var code := _ws.get_close_code()
				ws_label.text = "WebSocket: Closed (%d)" % code
	while _ws.get_available_packet_count() > 0:
		var msg := _ws.get_packet().get_string_from_utf8()
		ws_label.text = "WebSocket Echo: %s" % msg

func _on_ping_pressed() -> void:
	_clicks += 1
	status_label.text = "Button clicked %d time(s)" % _clicks
	if _ws.get_ready_state() == WebSocketPeer.STATE_OPEN:
		_ws.send_text("PING_%d" % _clicks)
