extends SceneTree
var g
var errors=0

func _initialize():
	call_deferred("run")

func check(ok,msg):
	if not ok:
		printerr("FAIL ",msg)
		errors+=1

func mount_fan(x,y=1.28):
	var source=g.loose[0]
	for p in g.loose:
		if p.kind=="fan":
			source=p
			break
	g.take(source)
	g.attach(source,Vector3(x,y,2.55),0.0)

func trip(boost,order):
	g.order=order
	g.restart()
	var v=g.van
	if boost:mount_fan(0.0)
	g.toggle_drive()
	var min_speed=100.0
	var offroad=0
	var high=0.0
	var dt=1.0/60
	for j in range(5100):
		var s=-v.position.z
		var future=g.map.point(s+maxf(8,v.speed*.61))
		var aim=atan2(v.position.x-future.x,v.position.z-future.z)
		var err=wrapf(aim-v.heading,-PI,PI)
		var turn=clampf(err*4.3-v.yaw_rate*.31,-1.0,1.0)
		var push=boost and s>91 and s<194 and v.charge>2.0
		g.drive(dt,[1.0,turn,push,false])
		g.timer+=dt
		if absf(g.map.mid(s)-v.position.x)>6:offroad+=1
		if s>120 and s<181:min_speed=minf(min_speed,v.speed)
		high=maxf(high,v.speed)
		if g.state=="done":break
	print("order=",order," boost=",boost," seconds=%.2f climb_min=%.1f top=%.1f offroad="%[g.timer,min_speed*3.6,high*3.6],offroad," integrity=",v.integrity," s=",-v.position.z)
	check(g.state=="done" and g.score>=240,"delivery loop")
	check(offroad<90,"route follow")
	return g.timer

func run():
	g=load("res://main.tscn").instantiate()
	root.add_child(g)
	g.set_physics_process(false)
	g.test_mode=true
	await physics_frame
	await physics_frame
	g.start()
	g.yaw=-.23
	g.pitch=-.185
	g.walk_cam()
	g.targeting()
	check(g.focus.get("kind")=="fan","first fan targeting")
	if g.focus.get("kind")=="fan":
		g.interact()
		g.yaw=.35
		g.pitch=-.06
		g.walk_cam()
		g.targeting()
		check(g.snap.get("ok",false),"rear mounting surface")
		g.interact()
		check(g.van.fans==1,"attach")
		g.targeting()
		check(g.focus.get("kind")=="fan","aim to detach")
		g.interact()
		check(g.van.fans==0 and not g.held.is_empty(),"detach")
		g.drop(true)
		check(g.held.is_empty() and g.loose.size()==8,"throw")
	g.restart()
	mount_fan(.78)
	var v=g.van
	for j in 60:v.tick(1.0/60.0,1,0,true,false)
	var lean=v.heading
	check(lean>.08 and v.charge<99,"offset torque")
	print("fan at right x=0.78, yaw after 1 s = %.2f deg" %rad_to_deg(lean))
	mount_fan(-.78)
	check(absf(v.torque.y)<.1,"balanced thrust")
	var batt
	for p in g.loose:
		if p.kind=="battery":batt=p
	g.take(batt)
	g.attach(batt,Vector3(0,2.8,.81),0.0)
	check(v.capacity==200 and v.charge>160,"battery")
	g.take(batt)
	check(v.capacity==100,"disconnect battery")
	g.drop(false)
	g.restart()
	g.toggle_drive()
	g.pause()
	check(g.state=="pause","pause")
	g.pause()
	check(g.state=="drive","resume")
	var plain=trip(false,0)
	await process_frame
	var fast=trip(true,0)
	check(fast<plain,"boost saves time")
	await process_frame
	trip(false,1)
	await process_frame
	trip(true,2)
	await process_frame
	g.restart()
	g.toggle_drive()
	g.van.recover()
	g.toggle_drive()
	check(g.state=="walk","exit vehicle")
	print("errors=",errors)
	g.snd.engine(0,false,false)
	for i in 5:await process_frame
	quit(0 if not errors else 1)
