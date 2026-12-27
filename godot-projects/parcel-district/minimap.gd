extends Control
var truck := Vector2.ZERO
var target := Vector2.ZERO
var tile := 5.0
func _draw():
	var rect := Rect2(Vector2(8,8), size-Vector2(16,16))
	draw_style_box(_panel(),Rect2(Vector2.ZERO,size))
	var region := rect.grow(-8)
	for i in range(-6,7,3):
		var a := _map(Vector2(i*tile,-6*tile),region)
		var b := _map(Vector2(i*tile,6*tile),region)
		draw_line(a,b,Color("#57737c"),5.0)
		a=_map(Vector2(-6*tile,i*tile),region)
		b=_map(Vector2(6*tile,i*tile),region)
		draw_line(a,b,Color("#57737c"),5.0)
	draw_line(_map(truck,region),_map(target,region),Color("#f9c96b"),1.0)
	draw_circle(_map(target,region),5,Color("#f9c96b"))
	draw_circle(_map(truck,region),4,Color("#5ee7d6"))
func _map(p:Vector2, rect:Rect2)->Vector2:
	return rect.position+(p/float(12*tile)+Vector2(0.5,0.5))*rect.size
func _panel()->StyleBoxFlat:
	var st:=StyleBoxFlat.new()
	st.bg_color=Color("#162a36ee")
	st.corner_radius_top_left=12
	st.corner_radius_top_right=12
	st.corner_radius_bottom_left=12
	st.corner_radius_bottom_right=12
	return st
