extends SceneTree
# Run with --script res://tests/preview.gd -- --smoke to capture the test drive.
var g
func _initialize():call_deferred("run")
func frames(count):
	for i in count:await process_frame
func shot(id):
	await frames(4)
	await RenderingServer.frame_post_draw
	var path=ProjectSettings.globalize_path("res://../"+id+".png")
	root.get_texture().get_image().save_png(path)
	print("CAPTURE ",id)
func run():
	g=load("res://main.tscn").instantiate()
	root.add_child(g)
	await frames(8)
	await shot("menu")
	g.start()
	await shot("walk")
	var p=g.loose[0]
	print("fan ",p.body.global_position," rotor ",p.rotor)
	var v=p.body.global_position-g.cam.global_position
	g.yaw=atan2(-v.x,-v.z)
	g.pitch=atan2(v.y,Vector2(v.x,v.z).length())
	await frames(5)
	print("focus ",g.focus.get("kind"))
	g.interact()
	g.yaw=.35
	g.pitch=-.06
	await shot("attach")
	print("snap ",g.snap)
	g.interact()
	g.toggle_drive()
	await shot("drive")
	print("drive ",g.state," fans ",g.van.fans)
	g.van.position=g.map.point(64)
	g.van.recover()
	g.van.speed=17
	g.begun=true
	await frames(28)
	await shot("road")
	g.pause()
	await shot("pause")
	g.pause()
	g.van.position=g.map.point(344.95)
	g.van.speed=15
	g.van.heading=0
	await frames(10)
	await shot("done")
	g.restart(true)
	await frames(5)
	print("next ",g.state," order ",g.order)
	quit()
