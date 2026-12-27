extends Node3D
const TILE := 5.0
const LIMIT := 31.9
const TOTAL := 8
const SHIFT := 210.0
const CITY := "res://art/city/"
const CARS := "res://art/vehicles/"
const JOBS := [
 [Vector2(-6,-3),Vector2(3,6),"Parkviertel","Südbahnhof"],
 [Vector2(0,-6),Vector2(-6,3),"Norddepot","Westmarkt"],
 [Vector2(6,-3),Vector2(0,3),"Ostgarage","Rathaus"],
 [Vector2(-3,0),Vector2(6,6),"Werkstatt","Südost"],
 [Vector2(3,-6),Vector2(-6,-6),"Nordpassage","Hafen am Nordring"],
 [Vector2(6,0),Vector2(-3,6),"Ostmarkt","Südpark"],
 [Vector2(0,-3),Vector2(6,-6),"Logistikzentrum","Nordost"],
 [Vector2(-6,0),Vector2(0,6),"Westdepot","Hauptlager"]
]
var rng := RandomNumberGenerator.new()
var truck: CharacterBody3D
var car_model: Node3D
var cam: Camera3D
var beacon: Node3D
var beacon_label: Label3D
var marker_ring: MeshInstance3D
var state := "menu"
var delivered := 0
var cash := 0
var best := 0
var remaining := SHIFT
var picking := true
var target := Vector3.ZERO
var smooth_dir := Vector3.ZERO
var visual_yaw := 0.0
var boost := false
var time_anim := 0.0
var ui: Control
var layer: CanvasLayer
var mission: Label
var stats: Label
var timer: Label
var prompt: Label
var map_control: Control
var dialog: PanelContainer
var title_label: Label
var desc_label: Label
var primary: Button
var secondary: Button
var controls := {}
var model_cache := {}

func _ready():
	rng.seed=42
	_setup_input()
	_make_world()
	_make_truck()
	_make_beacon()
	_make_ui()
	_read_best()
	_show_menu()
	print("PARCEL_READY")
	if "--self-test" in OS.get_cmdline_user_args():
		_self_test()

func _setup_input():
	var binds={"left":[KEY_A,KEY_LEFT],"right":[KEY_D,KEY_RIGHT],"up":[KEY_W,KEY_UP],"down":[KEY_S,KEY_DOWN],"boost":[KEY_SHIFT],"pause":[KEY_ESCAPE,KEY_P]}
	for name in binds:
		if not InputMap.has_action(name):
			InputMap.add_action(name)
		for key in binds[name]:
			var e:=InputEventKey.new()
			e.physical_keycode=key
			InputMap.action_add_event(name,e)

func _model(path:String,pos:Vector3,factor:float=1.0,rot:float=0.0,parent:Node3D=null)->Node3D:
	if not model_cache.has(path):
		model_cache[path]=load(path)
	var node:Node3D=model_cache[path].instantiate()
	(parent if parent else self).add_child(node)
	node.position=pos
	node.rotation.y=rot
	node.scale=Vector3.ONE*factor
	return node

func _material(color:Color)->StandardMaterial3D:
	var m:=StandardMaterial3D.new()
	m.albedo_color=color
	m.roughness=0.88
	return m

func _make_world():
	var world_environment:=WorldEnvironment.new()
	var env:=Environment.new()
	env.background_mode=Environment.BG_COLOR
	env.background_color=Color("#b9dbe0")
	env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color=Color("#eaf7ff")
	env.ambient_light_energy=0.72
	world_environment.environment=env
	add_child(world_environment)
	var sun:=DirectionalLight3D.new()
	sun.rotation_degrees=Vector3(-52,-28,0)
	sun.light_energy=1.2
	sun.shadow_enabled=true
	sun.directional_shadow_max_distance=70
	add_child(sun)
	var ground:=MeshInstance3D.new()
	var plane:=PlaneMesh.new()
	plane.size=Vector2(68,68)
	ground.mesh=plane
	ground.material_override=_material(Color("#68988a"))
	ground.position.y=-0.08
	add_child(ground)
	var houses:=["building-small-a","building-small-b","building-small-c","building-small-d","building-garage"]
	for x in range(-6,7):
		for z in range(-6,7):
			var pos:=Vector3(x*TILE,0,z*TILE)
			var road_x:=x%3==0
			var road_z:=z%3==0
			if road_x or road_z:
				var name:="road-intersection" if road_x and road_z else ("road-straight-lightposts" if (x+z)%2==0 else "road-straight")
				_model(CITY+name+".glb",pos,TILE,PI/2 if road_z and not road_x else 0)
			else:
				var name:String
				var is_park:=((x+z)%5==0 or (x==-2 and z==-2))
				if is_park: name="grass-trees"
				elif (x+z)%7==0: name="pavement-fountain"
				else: name=houses[rng.randi_range(0,houses.size()-1)]
				_model(CITY+name+".glb",pos,TILE,rng.randi_range(0,3)*PI/2)
				var body:=StaticBody3D.new()
				body.position=pos+Vector3(0,1.0,0)
				var shape:=CollisionShape3D.new()
				var box:=BoxShape3D.new()
				box.size=Vector3(4.4,2,4.4)
				shape.shape=box
				body.add_child(shape)
				add_child(body)
	cam=Camera3D.new()
	cam.projection=Camera3D.PROJECTION_ORTHOGONAL
	cam.size=31.0
	cam.position=Vector3(0,25,24)
	add_child(cam)
	cam.look_at(Vector3.ZERO)
	cam.current=true

func _make_truck():
	truck=CharacterBody3D.new()
	truck.motion_mode=CharacterBody3D.MOTION_MODE_FLOATING
	add_child(truck)
	var hit:=CollisionShape3D.new()
	var hitbox:=SphereShape3D.new()
	hitbox.radius=0.61
	hit.shape=hitbox
	truck.add_child(hit)
	car_model=_model(CARS+"vehicle-truck-yellow.glb",Vector3(0,0.25,0),1.25,0,truck)

func _make_beacon():
	beacon=Node3D.new()
	add_child(beacon)
	marker_ring=MeshInstance3D.new()
	var ring:=TorusMesh.new()
	ring.inner_radius=1.15
	ring.outer_radius=1.37
	marker_ring.mesh=ring
	var mat:=StandardMaterial3D.new()
	mat.albedo_color=Color("#fcc75b")
	mat.emission_enabled=true
	mat.emission=Color("#ffb640")
	mat.emission_energy_multiplier=1.2
	marker_ring.material_override=mat
	beacon.add_child(marker_ring)
	beacon_label=Label3D.new()
	beacon_label.position.y=2.7
	beacon_label.billboard=BaseMaterial3D.BILLBOARD_ENABLED
	beacon_label.font_size=42
	beacon_label.outline_size=9
	beacon_label.modulate=Color("#fff3c8")
	beacon_label.no_depth_test=true
	beacon.add_child(beacon_label)
	beacon.hide()

func _style(bg:Color,radius:int=12)->StyleBoxFlat:
	var s:=StyleBoxFlat.new()
	s.bg_color=bg
	s.corner_radius_top_left=radius
	s.corner_radius_top_right=radius
	s.corner_radius_bottom_left=radius
	s.corner_radius_bottom_right=radius
	s.content_margin_left=18
	s.content_margin_right=18
	s.content_margin_top=12
	s.content_margin_bottom=12
	return s

func _label(text:String,sz:int,color:Color=Color.WHITE)->Label:
	var l:=Label.new()
	l.text=text
	l.add_theme_font_size_override("font_size",sz)
	l.add_theme_color_override("font_color",color)
	l.mouse_filter=Control.MOUSE_FILTER_IGNORE
	return l

func _button(text:String)->Button:
	var b:=Button.new()
	b.text=text
	b.add_theme_font_size_override("font_size",18)
	b.add_theme_color_override("font_color",Color("#122a31"))
	b.add_theme_color_override("font_hover_color",Color("#122a31"))
	b.add_theme_stylebox_override("normal",_style(Color("#65e0c3"),9))
	b.add_theme_stylebox_override("hover",_style(Color("#a4f6df"),9))
	b.add_theme_stylebox_override("pressed",_style(Color("#37b99b"),9))
	b.custom_minimum_size=Vector2(0,44)
	return b

func _make_ui():
	layer=CanvasLayer.new()
	add_child(layer)
	ui=Control.new()
	layer.add_child(ui)
	ui.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	ui.mouse_filter=Control.MOUSE_FILTER_IGNORE
	var top:=PanelContainer.new()
	ui.add_child(top)
	top.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	top.offset_left=18;top.offset_right=-18;top.offset_top=15;top.offset_bottom=80
	top.add_theme_stylebox_override("panel",_style(Color("#132a37ef")))
	var row:=HBoxContainer.new()
	row.add_theme_constant_override("separation",24)
	top.add_child(row)
	row.add_child(_label("PARCEL DISTRICT",23,Color("#77e8ca")))
	mission=_label("Schicht bereit",19)
	mission.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	row.add_child(mission)
	stats=_label("0 / 8   ·   0 €",19,Color("#ffd77c"))
	row.add_child(stats)
	timer=_label("03:30",21)
	row.add_child(timer)
	var pause_button:=_button("Ⅱ")
	pause_button.pressed.connect(_toggle_pause)
	row.add_child(pause_button)
	var info:=PanelContainer.new()
	ui.add_child(info)
	info.position=Vector2(20,94)
	info.add_theme_stylebox_override("panel",_style(Color("#132a37e8")))
	prompt=_label("Gelber Kreis = dein nächstes Ziel",18)
	info.add_child(prompt)
	map_control=preload("res://minimap.gd").new()
	ui.add_child(map_control)
	map_control.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	map_control.offset_left=-200;map_control.offset_right=-20
	map_control.offset_top=94;map_control.offset_bottom=274
	map_control.mouse_filter=Control.MOUSE_FILTER_IGNORE
	var pad:=Control.new()
	ui.add_child(pad)
	pad.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT)
	pad.offset_left=26;pad.offset_top=-166;pad.offset_right=210;pad.offset_bottom=-18
	pad.mouse_filter=Control.MOUSE_FILTER_IGNORE
	_touch_button(pad,"↑","up",Vector2(60,0))
	_touch_button(pad,"←","left",Vector2(0,54))
	_touch_button(pad,"↓","down",Vector2(60,54))
	_touch_button(pad,"→","right",Vector2(120,54))
	var boost_button:=_button("TURBO")
	ui.add_child(boost_button)
	boost_button.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_RIGHT)
	boost_button.offset_left=-158;boost_button.offset_right=-20
	boost_button.offset_top=-74;boost_button.offset_bottom=-20
	boost_button.button_down.connect(func():Input.action_press("boost"))
	boost_button.button_up.connect(func():Input.action_release("boost"))
	var hint:=_label("WASD / Pfeile   ·   SHIFT Turbo   ·   ESC Pause",16,Color("#e9f4f3"))
	ui.add_child(hint)
	hint.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	hint.offset_left=-230;hint.offset_right=230;hint.offset_top=-36;hint.offset_bottom=-10
	hint.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	dialog=PanelContainer.new()
	ui.add_child(dialog)
	dialog.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	dialog.offset_left=-245;dialog.offset_right=245;dialog.offset_top=-165;dialog.offset_bottom=165
	dialog.add_theme_stylebox_override("panel",_style(Color("#122b38fa"),18))
	var column:=VBoxContainer.new()
	column.add_theme_constant_override("separation",16)
	dialog.add_child(column)
	title_label=_label("Parcel District",38,Color("#70ebca"))
	title_label.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	column.add_child(title_label)
	desc_label=_label("",20)
	desc_label.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	desc_label.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	desc_label.custom_minimum_size=Vector2(430,95)
	column.add_child(desc_label)
	primary=_button("Schicht starten")
	primary.pressed.connect(_primary_action)
	column.add_child(primary)
	secondary=_button("Neustart")
	secondary.pressed.connect(_start_run)
	column.add_child(secondary)

func _touch_button(parent:Control,text:String,action:String,pos:Vector2):
	var b:=_button(text)
	parent.add_child(b)
	b.position=pos
	b.custom_minimum_size=Vector2(54,48)
	b.button_down.connect(func():Input.action_press(action))
	b.button_up.connect(func():Input.action_release(action))
	controls[action]=b

func _show_menu():
	state="menu"
	title_label.text="Parcel District"
	desc_label.text="Acht Lieferungen. Eine Stadt. Deine Schicht.\nHole Pakete ab, liefere sie pünktlich und verdiene Geld.\nBestleistung: %d €"%best
	primary.text="Schicht starten"
	secondary.hide()
	dialog.show()
	primary.grab_focus()

func _start_run():
	delivered=0;cash=0;remaining=SHIFT;picking=true
	truck.position=Vector3(0,0,0)
	smooth_dir=Vector3.ZERO
	truck.velocity=Vector3.ZERO
	visual_yaw=0
	state="playing"
	dialog.hide()
	primary.release_focus()
	print("PARCEL_START")
	_set_target()
	_update_hud()

func _set_target():
	var job:Array=JOBS[delivered]
	var tile:Vector2=job[0] if picking else job[1]
	target=Vector3(tile.x*TILE,0.1,tile.y*TILE)
	beacon.position=target
	beacon_label.text="ABHOLUNG" if picking else "LIEFERUNG"
	beacon.show()

func _check_goal():
	if state!="playing" or truck.position.distance_to(target)>2.0: return
	if picking:
		picking=false
		print("PARCEL_PICKUP")
		_set_target()
	else:
		delivered+=1
		cash+=120+delivered*15
		remaining=minf(remaining+10,SHIFT)
		if delivered==TOTAL:
			_finish(true)
			return
		picking=true
		_set_target()
	_update_hud()

func _update_hud():
	stats.text="%d / %d   ·   %d €"%[delivered,TOTAL,cash]
	timer.text="%02d:%02d"%[int(ceil(remaining))/60,int(ceil(remaining))%60]
	if delivered<TOTAL:
		var job:Array=JOBS[delivered]
		mission.text=("Abholen: "+job[2]) if picking else ("Liefern: "+job[3])
	prompt.text=("%s  ·  %d m  ·  %s"%["Abholung" if picking else "Lieferung",int(truck.position.distance_to(target)),"Turbo bereit" if delivered>=3 else "Turbo ab 3 Lieferungen"]) if state=="playing" else "Gelber Kreis = nächstes Ziel"

func _finish(success:bool):
	state="won" if success else "lost"
	beacon.hide()
	if success:cash+=int(remaining)*3
	if cash>best:
		best=cash
		var file:=FileAccess.open("user://parcel-best.txt",FileAccess.WRITE)
		if file:file.store_string(str(best))
	title_label.text="Schicht geschafft!" if success else "Schicht beendet"
	desc_label.text="%d von %d Lieferungen · %d €\nBestleistung: %d €"%[delivered,TOTAL,cash,best]
	primary.text="Nochmal spielen"
	secondary.hide()
	dialog.show()
	_update_hud()

func _read_best():
	if FileAccess.file_exists("user://parcel-best.txt"):
		best=int(FileAccess.get_file_as_string("user://parcel-best.txt"))

func _primary_action():
	if state=="paused":_toggle_pause()
	else:_start_run()

func _toggle_pause():
	if state=="playing":
		state="paused";truck.velocity=Vector3.ZERO;smooth_dir=Vector3.ZERO
		title_label.text="Pause"
		desc_label.text="Deine Schicht wartet.\n%d Lieferungen erledigt."%delivered
		primary.text="Weiterspielen"
		secondary.show()
		dialog.show()
	elif state=="paused":
		state="playing"
		dialog.hide()

func _unhandled_input(event:InputEvent):
	if event.is_action_pressed("pause"):_toggle_pause()

func _physics_process(delta:float):
	time_anim+=delta
	if state=="playing":
		remaining=maxf(0,remaining-delta)
		if remaining<=0:
			_finish(false)
			return
		var v:=Input.get_vector("left","right","up","down")
		var desired:=Vector3(v.x,0,v.y)
		boost=Input.is_action_pressed("boost") and delivered>=3
		var speed:=12.5 if boost else 8.5
		smooth_dir=smooth_dir.move_toward(desired,delta*5.0)
		truck.velocity=smooth_dir*speed
		truck.move_and_slide()
		truck.position.x=clampf(truck.position.x,-LIMIT,LIMIT)
		truck.position.z=clampf(truck.position.z,-LIMIT,LIMIT)
		if desired.length()>0.05:
			visual_yaw=lerp_angle(visual_yaw,atan2(desired.x,desired.z),minf(delta*9,1))
			car_model.rotation.y=visual_yaw
		_check_goal()
		_update_hud()
	if beacon.visible:
		marker_ring.position.y=0.18+sin(time_anim*4)*0.08
		beacon_label.position.y=2.6+sin(time_anim*3)*0.15
	var focus:=truck.position
	cam.position=cam.position.lerp(focus+Vector3(0,25,24),minf(delta*4.5,1))
	cam.look_at(focus)
	map_control.truck=Vector2(truck.position.x,truck.position.z)
	map_control.target=Vector2(target.x,target.z)
	map_control.queue_redraw()

func _self_test():
	_start_run()
	var start:=truck.position
	Input.action_press("right")
	for i in range(25): await get_tree().physics_frame
	Input.action_release("right")
	if truck.position.x<=start.x+0.5:
		push_error("Driving test failed")
		get_tree().quit(1)
		return
	_toggle_pause()
	if state!="paused":
		get_tree().quit(1)
		return
	_toggle_pause()
	for i in range(TOTAL):
		truck.position=target
		_check_goal()
		if picking:
			push_error("Pickup test failed")
			get_tree().quit(1)
			return
		truck.position=target
		_check_goal()
	if state!="won" or delivered!=TOTAL or cash<1000:
		push_error("Delivery test failed")
		get_tree().quit(1)
		return
	_start_run()
	remaining=0.01
	await get_tree().physics_frame
	await get_tree().physics_frame
	if state!="lost":
		push_error("Timer test failed")
		get_tree().quit(1)
		return
	print("PARCEL_TEST_OK movement, pause, 8 deliveries, score, timer")
	get_tree().quit()
