extends Node3D

const Art=preload("res://src/art.gd")
const Route=preload("res://src/route.gd")
const Ride=preload("res://src/ride.gd")
const Screen=preload("res://src/screen.gd")
const Sound=preload("res://src/sound.gd")
const ITEMS={
	"fan":["工业风扇",43,Vector3(.76,.83,.45),"车尾朝后吹可助推，偏装会跑偏"],
	"battery":["蓄电池",34,Vector3(.67,.49,.45),"自动接线，电量上限翻倍"],
	"wheel":["备用轮胎",36,Vector3(.37,.82,.82),"防撞缓冲，每次货损减 5%"],
	"board":["旧木板",27,Vector3(1.67,.45,.2),"加固车厢，每次货损减 5%"],
	"fridge":["二手冰箱",255,Vector3(.85,1.5,.82),"很重，顺路捎上多赚 185"],
	"generator":["发电机",92,Vector3(.9,.74,.76),"松开助推后快速回电"],
	"fuel":["备用油桶",26,Vector3(.46,.64,.32),"补给发动机，动力增加 11%"],
	"ice":["冷藏箱",145,Vector3(1.22,.82,.82),"任务货物，送到山顶收货站"]
}
var art=Art.new()
var cam=Camera3D.new()
var player=CharacterBody3D.new()
var van
var map
var lot
var hud
var snd
var state="menu"
var previous="walk"
var parts=[]
var loose=[]
var held={}
var focus={}
var snap={}
var yaw=0.0
var pitch=-.155
var timer=0.0
var world_time=0.0
var begun=false
var score=0
var earned=0
var tokens=0
var record=0
var best=0.0
var order=0
var tip=""
var tip_time=0.0
var lookback=false
var hint=""
var camera_orbit=0.0
var step_cycle=0.0
var cab=false
var base_fov=70.0
var last_mount=false
var assist
var test_mode=false
var active_cam=false
var hit_delay=0.0
var pickups=0

func _ready():
	test_mode="--smoke" in OS.get_cmdline_user_args()
	add_child(cam)
	cam.current=true
	cam.near=.052
	cam.far=370
	add_child(player)
	player.collision_layer=4
	player.collision_mask=1|2
	player.floor_snap_length=.5
	var shape=CapsuleShape3D.new()
	shape.height=1.78
	shape.radius=.306
	var col=CollisionShape3D.new()
	col.shape=shape
	col.position.y=.9
	player.add_child(col)
	snd=Sound.new()
	add_child(snd)
	hud=Screen.new()
	var canvas=CanvasLayer.new()
	add_child(canvas)
	canvas.add_child(hud)
	hud.init(self)
	var save=ConfigFile.new()
	if save.load("user://trips.cfg")==OK:
		record=int(save.get_value("career","best_score",0))
		best=float(save.get_value("career","best_time",0))
		make_lot()
	else:make_lot()
	mode("menu")
	title_cam()

func make_lot():
	if is_instance_valid(lot):
		remove_child(lot)
		lot.queue_free()
	parts.clear()
	loose.clear()
	focus={}
	snap={}
	held={}
	lot=art.group(self)
	map=Route.new()
	lot.add_child(map)
	map.make(art,order)
	van=Ride.new()
	lot.add_child(van)
	van.build(art,map)
	van.position.y=.045
	var box=piece("ice",Vector3.ZERO)
	attach(box,Vector3(0,2.94,-.72),0.0)
	for item in [
		["fan",2.14,.65,2.45],["battery",-2.18,.65,2.45],
		["fuel",-3.68,0,.8],["wheel",-3.64,0,2.13],
		["board",-2.84,0,-2.32],["generator",3.6,0,1.1],
		["fridge",3.63,0,-1.65],["fan",-3.34,0,-.63]]:
		var p=piece(item[0],Vector3(item[1],item[2]+ITEMS[item[0]][2].y*.5+.022,item[3]))
		loose.append(p)
	assist=art.group(lot)
	art.box(assist,0,0,0,.037,.04,.8,"63ffcb")
	for i in [-1,1]:art.box(assist,.095*i,0,.285,.043,.042,.293,"63ffcb",0,-44*i)
	assist.visible=false
	timer=0
	begun=false
	tokens=0
	pickups=0
	tip_time=0
	cab=false
	camera_orbit=0
	yaw=0
	pitch=-.21
	player.position=Vector3(1.32,.055,5.92)
	player.velocity=Vector3.ZERO
	cam.fov=base_fov
	walk_cam()

func piece(kind,pos):
	var node=RigidBody3D.new()
	lot.add_child(node)
	node.position=pos
	node.mass=ITEMS[kind][1]
	node.collision_layer=8
	node.collision_mask=1|2|8
	node.continuous_cd=true
	var col=art.collider(node,Vector3.ZERO,ITEMS[kind][2])
	var visual=art.group(node)
	var rotor=art.part(visual,kind)
	return {"kind":kind,"body":node,"visual":visual,"col":col,"kg":ITEMS[kind][1],"size":ITEMS[kind][2],"rotor":rotor,"local":Vector3.ZERO,"angle":0.0,"fixed":false}

func mode(to):
	state=to
	Input.mouse_mode=Input.MOUSE_MODE_CAPTURED if to in ["walk","drive"] and not test_mode else Input.MOUSE_MODE_VISIBLE
	hud.queue_redraw()
	camera_orbit=0
	if to=="walk":walk_cam()

func start():
	mode("walk")
	notice("先按 E 拿右边的风扇，或靠近车按 F 直接发车",4)
	snd.play_fx("ready")

func notice(txt,duration=2.1):
	tip=txt
	tip_time=duration

func attach(p,pos,angle):
	var node=p.body
	node.freeze=true
	node.collision_layer=0
	node.collision_mask=0
	node.reparent(van,false)
	node.position=pos
	node.rotation=Vector3(0,angle,0)
	p.fixed=true
	p.local=pos
	p.angle=angle
	parts.append(p)
	van.configure(parts)
	held={}
	snap={}
	focus={}

func take(p):
	if p.is_empty():return
	if p.kind=="ice":
		notice("这是客户的冰，已经绑好啦")
		return
	if p.fixed:
		parts.erase(p)
		p.fixed=false
		p.body.reparent(lot,true)
		van.configure(parts)
	else:loose.erase(p)
	p.body.freeze=true
	p.body.collision_layer=0
	p.body.collision_mask=0
	p.angle=0.0
	held=p
	focus={}
	snd.play_fx("pick")
	tip_time=0

func drop(throw_it):
	if held.is_empty():return
	var p=held
	var n=p.body
	var dir=-cam.global_basis.z
	n.global_position=cam.global_position+dir*1.34
	n.position.y=maxf(n.position.y,map.hill(-n.position.z)+p.size.y*.5+.04)
	n.freeze=false
	n.collision_layer=8
	n.collision_mask=1|2|8
	n.linear_velocity=dir*(8.0 if throw_it else 1.45)+Vector3.UP*1.5
	n.angular_velocity=Vector3(2.3,1.9,0) if throw_it else Vector3.ZERO
	loose.append(p)
	held={}
	snap={}
	assist.visible=false
	snd.play_fx("pick")

func near_van():
	var q=van.to_local(player.position)
	return absf(q.x)<3.44 and absf(q.z)<6.15 and absf(q.y)<3.2

func ray(len_m,mask):
	var end=cam.global_position-cam.global_basis.z*len_m
	var query=PhysicsRayQueryParameters3D.create(cam.global_position,end,mask)
	return get_world_3d().direct_space_state.intersect_ray(query)

func interact():
	if not held.is_empty():
		if snap.is_empty():
			notice("对准车尾、侧面或车顶焊接，右键放下")
			return
		if not snap.ok:
			notice("这里被占了，稍微挪一下")
			return
		var p=held
		attach(p,snap.pos,p.angle)
		assist.visible=false
		snd.play_fx("weld")
		notice("已焊接 "+ITEMS[p.kind][0]+"   ·   "+ITEMS[p.kind][3])
	elif not focus.is_empty():take(focus)
	elif near_van():toggle_drive()

func targeting():
	focus={}
	snap={}
	hint=""
	assist.visible=false
	var look=-cam.global_basis.z
	if held.is_empty():
		var target=ray(4.45,1|2|8)
		var nearest=100.0
		for p in loose+parts:
			var v=p.body.global_position-cam.global_position
			var along=v.dot(look)
			var dist=v.length()
			if dist>4.65 or along<.08:continue
			var miss=(v-look*along).length()
			var direct=not target.is_empty() and target.collider==p.body
			if not direct and miss>maxf(.5,p.size.length()*.44)+dist*.079:continue
			if not target.is_empty() and not direct and cam.global_position.distance_to(target.position)+.68<along:continue
			var rank=miss+.115*dist-(.5 if direct else 0)
			if rank<nearest:
				focus=p
				nearest=rank
		if not focus.is_empty():
			hint=("任务货物  ·  冰块" if focus.kind=="ice" else "E  "+("拆下 " if focus.fixed else "拿起 ")+ITEMS[focus.kind][0])
		elif near_van():hint="F   上车驾驶"
		return
	var n=held.body
	var hit=ray(4.7,2)
	if hit.is_empty() and near_van() and pitch>-.13:
		var top=van.to_local(cam.position+look*2.85)
		if absf(top.x)<1.4 and absf(top.z)<2.8:
			hit={"position":van.to_global(Vector3(top.x,2.39,top.z))}
	if hit.is_empty():
		n.global_position=cam.position+cam.global_basis*Vector3(.38,-.31,-1.36)
		n.rotation=Vector3(0,yaw+held.angle,0)
		hint="对准车身安装  ·  "+ITEMS[held.kind][0]
		return
	var loc=van.to_local(hit.position)
	var sz=held.size
	var w=absf(cos(held.angle))*sz.x+absf(sin(held.angle))*sz.z
	var d=absf(cos(held.angle))*sz.z+absf(sin(held.angle))*sz.x
	var pos=Vector3.ZERO
	if loc.y>=2.19:
		pos=Vector3(clampf(loc.x,-.81,.81),2.54+sz.y*.5,clampf(loc.z,-1.78,1.78))
	elif absf(loc.z)>2.22:
		pos=Vector3(clampf(loc.x,-.91,.91),clampf(loc.y,.58+sz.y*.5,2.05),signf(loc.z)*(2.34+d*.5))
	else:
		pos=Vector3(signf(loc.x)*(1.19+w*.5),clampf(loc.y,.6+sz.y*.5,2.08),clampf(loc.z,-1.82,1.82))
	pos=pos.snapped(Vector3(.05,.05,.05))
	var clear=true
	for other in parts:
		var osz=other.size
		var delta=(pos-other.local).abs()
		var ow=absf(cos(other.angle))*osz.x+absf(sin(other.angle))*osz.z
		var od=absf(cos(other.angle))*osz.z+absf(sin(other.angle))*osz.x
		if delta.x<(ow+w)*.49 and delta.y<(osz.y+sz.y)*.49 and delta.z<(od+d)*.49:clear=false
	snap={"pos":pos,"ok":clear}
	n.global_transform=van.global_transform*Transform3D(Basis(Vector3.UP,held.angle),pos)
	hint="E   焊接 "+ITEMS[held.kind][0] if clear else "位置重叠 · 移动准星"
	if held.kind=="fan":
		assist.visible=true
		assist.global_transform=n.global_transform
		assist.position+=n.global_basis*Vector3(0,.5,.21)
		hint+="   ·   绿箭头为出风方向" if clear else ""

func toggle_drive():
	if state=="walk":
		if not near_van():
			notice("靠近面包车再上车")
			return
		if not held.is_empty():
			notice("先按 E 焊好或右键放下零件")
			return
		player.collision_layer=0
		player.position=Vector3(0,-30,0)
		focus={}
		mode("drive")
		van.engine_on=true
		snd.play_fx("ready")
		cam.global_position=van.position+Vector3(0,3.68,8.05).rotated(Vector3.UP,van.heading)
		drive_cam(.1)
		notice("按住空格开风扇，松开回电" if van.fans else "还没装风扇，直接开也能送达",2.8)
	elif state=="drive":
		if absf(van.speed)>3:
			notice("先按住 Shift 刹车，慢下来再下车")
			return
		van.park()
		player.collision_layer=4
		player.position=van.position+Vector3(2.4,.16,1.1).rotated(Vector3.UP,van.heading)
		player.position.y=map.hill(-player.position.z)+.1
		player.velocity=Vector3.ZERO
		yaw=van.heading+1.22
		pitch=-.24
		mode("walk")

func walk_cam():
	cam.global_position=player.position+Vector3(0,1.61+sin(step_cycle)*.024,0)
	cam.rotation=Vector3(pitch,yaw,0)
	cam.fov=base_fov

func walk(dt):
	var ir=Input.get_vector("ui_left","ui_right","ui_up","ui_down")
	var dir=Vector3(axis(KEY_D,KEY_A)+ir.x,0,axis(KEY_S,KEY_W)+ir.y).rotated(Vector3.UP,yaw).limit_length()
	var pace=(7.4 if key(KEY_SHIFT) else 4.42)*(.82 if not held.is_empty() else 1.0)
	player.velocity.x=dir.x*pace
	player.velocity.z=dir.z*pace
	player.velocity.y-=dt*18
	if player.is_on_floor() and key(KEY_SPACE):player.velocity.y=6
	player.move_and_slide()
	if dir.length()>.12:step_cycle+=dt*pace*2.15
	if player.position.y< -5:player.position=van.position+Vector3(0,1,4)
	walk_cam()
	targeting()

func title_cam():
	var ang=.64+sin(world_time*.26)*.12
	cam.position=Vector3(7.05*sin(ang),2.05,7.05*cos(ang))
	cam.look_at(Vector3(-1.23,1.55,1.22))
	cam.fov=59

func drive_cam(dt):
	var b=Basis(Vector3.UP,van.heading+camera_orbit)
	var height=map.rise(-van.position.z)
	var focus_at=van.position+Vector3.UP*1.26
	var offset=Vector3(0,3.86-height*4.0,8.32+.026*absf(van.speed))
	if cab:offset=Vector3(0,2.47,-1.96)
	var desired=van.position+b*offset
	desired.y=maxf(desired.y,map.hill(-desired.z)+1.25)
	cam.position=cam.position.lerp(desired,1.0-exp(-dt*(14.5 if cab else 8.7)))
	var goal=focus_at+b*Vector3(0,height*6.0,-5.5)
	if cab:goal=van.position+b*Vector3(0,1.9+height*15,-17)
	cam.look_at(goal)
	cam.rotate_object_local(Vector3.FORWARD,van.roll*-.21)
	cam.position.x+=randf_range(-1,1)*van.vibration*.37
	cam.fov=lerpf(cam.fov,(79 if van.boost else 66)+absf(van.speed)*.25,dt*5.4)

func key(k):return Input.is_physical_key_pressed(k)
func axis(pos,neg):return float(key(pos))-float(key(neg))

func drive(dt,controls=[]):
	var throttle=axis(KEY_W,KEY_S)+axis(KEY_UP,KEY_DOWN)
	var steering=axis(KEY_A,KEY_D)+axis(KEY_LEFT,KEY_RIGHT)
	var boosting=key(KEY_SPACE)
	var brake=key(KEY_SHIFT)
	if not controls.is_empty():
		throttle=controls[0]
		steering=controls[1]
		boosting=controls[2]
		brake=controls[3]
	if not begun and (throttle!=0 or boosting):begun=true
	if not begun:throttle=0
	van.tick(dt,clampf(throttle,-1,1),clampf(steering,-1,1),boosting,brake)
	if not Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT):
		camera_orbit=lerp_angle(camera_orbit,0,dt*7)
	drive_cam(dt)
	var s=-van.position.z
	for obj in map.obstacles:
		if not obj.visible:continue
		var delta=obj.to_local(van.position)
		if absf(delta.z)<1.91 and absf(delta.x)<2.69:
			obj.hide()
			var amount=van.bump(16 if absf(van.speed)>13 else 9)
			notice("撞飞施工牌！  货损 +%d%%"%amount,1.35)
			snd.play_fx("crash")
	for bit in map.loot:
		if bit.visible and bit.position.distance_to(van.position+Vector3.UP)<1.99:
			bit.hide()
			tokens+=1
			notice("捡到零件  +15",.77)
			snd.play_fx("coin")
	if s>=map.finish and absf(van.position.x-map.mid(s))<=6.3:
		complete()
	elif s>map.finish+1.5:
		van.recover()
		notice("从绿门中间交货")

func complete():
	score=maxi(0,int(240+van.integrity*3+tokens*15+van.bonus+maxf(0,66-timer)*5))
	earned+=score
	record=maxi(record,score)
	if timer>0:best=timer if best<=0 else minf(best,timer)
	if not test_mode:
		var save=ConfigFile.new()
		save.set_value("career","best_score",record)
		save.set_value("career","best_time",best)
		save.save("user://trips.cfg")
	van.park()
	snd.play_fx("win")
	mode("done")

func restart(advance=false):
	if advance:order=(order+1)%3
	make_lot()
	start()

func pause():
	if state in ["drive","walk"]:
		previous=state
		snd.engine(0,false,false)
		mode("pause")
	elif state=="pause":mode(previous)

func _notification(what):
	if what==NOTIFICATION_APPLICATION_FOCUS_OUT and not test_mode and is_instance_valid(hud) and state in ["drive","walk"]:
		pause()

func _unhandled_input(e):
	if e is InputEventMouseMotion:
		if state=="walk":
			yaw-=e.relative.x*.00225
			pitch=clampf(pitch-e.relative.y*.00225,-1.39,1.34)
		elif state=="drive" and Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT):
			camera_orbit-=e.relative.x*.005
		return
	if e is InputEventMouseButton and e.pressed:
		if state in ["menu","pause","done"] and e.button_index==MOUSE_BUTTON_LEFT:
			hud.click(e.position)
		elif state=="walk":
			match e.button_index:
				MOUSE_BUTTON_LEFT:
					if not held.is_empty() and snap.is_empty():drop(true)
					else:interact()
				MOUSE_BUTTON_RIGHT:drop(false)
				MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN:
					if not held.is_empty():held.angle+=(PI/4 if e.button_index==MOUSE_BUTTON_WHEEL_UP else -PI/4)
		return
	if not e is InputEventKey or not e.pressed or e.echo:return
	var k=e.physical_keycode
	if k==0:k=e.keycode
	if k==KEY_F11:
		var win=get_window()
		win.mode=Window.MODE_WINDOWED if win.mode==Window.MODE_FULLSCREEN else Window.MODE_FULLSCREEN
	if k==KEY_ESCAPE:
		pause()
		return
	if state in ["menu","pause","done"]:
		if k in [KEY_ENTER,KEY_SPACE]:
			match state:
				"menu":start()
				"pause":pause()
				"done":restart(true)
		elif k==KEY_R and state!="menu":restart()
		return
	if k==KEY_F:toggle_drive()
	if k==KEY_R:
		if state=="drive":
			van.recover()
			notice("已扶正，回到公路中央")
		else:
			if not held.is_empty():drop(false)
			player.position=van.position+Vector3(0,.56,4.1).rotated(Vector3.UP,van.heading)
			yaw=van.heading
			pitch=-.16
	if state=="walk":
		if k==KEY_E:interact()
		if k==KEY_Q and not held.is_empty():held.angle+=PI/4
	elif state=="drive" and k==KEY_C:cab=not cab

func _physics_process(dt):
	if state=="pause":return
	world_time+=dt
	if tip_time>0:tip_time-=dt
	map.animate(dt,world_time)
	match state:
		"menu":title_cam()
		"walk":walk(dt)
		"drive":drive(dt)
	if begun and state in ["walk","drive"]:timer+=dt
	for part in parts:
		if part.rotor and van.boost:part.rotor.rotate_z(dt*31.0)
	snd.engine(van.speed,state=="drive",van.boost)
	hud.queue_redraw()
