extends StaticBody3D
# Fixed-step arcade vehicle: +Z is the back of the van. All forces are in body space.
var wheels=[]
var speed=0.0
var heading=0.0
var lateral=0.0
var pitch=0.0
var roll=0.0
var yaw_rate=0.0
var vibration=0.0
var steering=0.0
var kick=0.0
var lift=0.0
var dy=0.0
var mass=1110.0
var com=Vector3(0,.76,0)
var fan_force=Vector3.ZERO
var torque=Vector3.ZERO
var pack=0
var spare=0
var fans=0
var generator=0
var load_kg=0
var charge=100.0
var capacity=100.0
var boost=false
var integrity=100
var shield=0
var gas=0
var bonus=0
var braking=false
var dust=[]
var brake_lamps=[]
var boost_lines=[]
var engine_on=false
var skid=0.0
var route

func build(art,map):
	route=map
	collision_layer=2
	collision_mask=0
	art.collider(self,Vector3(0,1.25,0),Vector3(2.13,2.18,4.51))
	wheels=art.van(self)
	for s in [-1,1]:
		var lamp=art.box(self,s*.9,.96,2.25,.13,.16,.02,"ff2814")
		var m=lamp.material_override
		m.emission_enabled=true
		m.emission=Color("ff2a16")
		m.emission_energy_multiplier=3
		brake_lamps.append(lamp)
		var trail=CPUParticles3D.new()
		trail.amount=35
		trail.local_coords=false
		trail.lifetime=.65
		trail.direction=Vector3(0,.38,1)
		trail.spread=28
		trail.initial_velocity_min=1
		trail.initial_velocity_max=3
		trail.gravity=Vector3(0,.45,0)
		trail.scale_amount_min=.1
		trail.scale_amount_max=.35
		trail.mesh=art.cube
		trail.material_override=art.mat("e7b77977")
		trail.emitting=false
		add_child(trail)
		trail.position=Vector3(s,.16,1.55)
		dust.append(trail)

func configure(parts):
	var old_capacity=capacity
	mass=1110
	com=Vector3(0,.76,0)*mass
	fan_force=Vector3.ZERO
	torque=Vector3.ZERO
	fans=0
	pack=0
	generator=0
	spare=0
	bonus=0
	gas=0
	for p in parts:
		var kg=p.kg
		mass+=kg
		com+=p.local*kg
		match p.kind:
			"battery":pack+=1
			"generator":generator+=1
			"fuel":gas+=1
			"wheel","board":spare+=1
			"fridge":bonus+=185
	com/=mass
	load_kg=int(mass)-1110
	for p in parts:
		if p.kind=="fan":
			fans+=1
			var f=Vector3.FORWARD.rotated(Vector3.UP,p.angle)*6100.0
			fan_force+=f
			torque+=(p.local-com).cross(f)
	capacity=100+pack*100
	charge=clampf(charge+capacity-old_capacity,0,capacity)

func tick(dt,throttle,turn,wants_boost,handbrake):
	var s=-position.z
	var edge=absf(position.x-route.mid(s))
	var dirt=edge>6.1
	steering=move_toward(steering,turn,dt*4.6)
	boost=wants_boost and fans>0 and charge>.08
	if boost:
		charge=maxf(0,charge-(14.0*fans)*dt)
	else:
		charge=minf(capacity,charge+(3.4+generator*9.0)*dt)
	var f=fan_force if boost else Vector3.ZERO
	var t=torque if boost else Vector3.ZERO
	var prev=speed
	var grade=route.rise(s)*cos(heading)
	var uphill=grade*9.81
	var motor=(4900.0+gas*530.0)*throttle
	braking=handbrake or throttle*speed<-.1
	if throttle*speed<0:motor*=2.45
	var a=(motor-f.z)/mass-uphill
	var drag=(.0056*speed*speed+.4)+(1.7+.013*speed*speed if dirt else 0.0)
	speed=move_toward(speed+a*dt,0,(drag+(13.5 if handbrake else 0.0))*dt)
	speed=clampf(speed,-9.0,41.0)
	var grip=clampf(absf(speed)/4.5,0,1)
	var desired=steering*signf(speed)*grip*(1.78-clampf(absf(speed)*.035,0,1.02))
	if handbrake:desired*=1.48
	var yaw_load=t.y/(mass*2.72)
	yaw_rate=lerpf(yaw_rate,desired+yaw_load,dt*(3.6 if dirt or handbrake else 7.1))
	heading=wrapf(heading+yaw_rate*dt,-PI,PI)
	lateral=lerpf(lateral,f.x/(mass*.78)+(yaw_rate*speed*(.41 if handbrake else .085)),dt*5.0)
	var step=Vector3(lateral*dt,0,-speed*dt).rotated(Vector3.UP,heading)
	var next=position+step
	if next.z>8:next.z=8;speed=0
	if next.z> -11:
		for wall in route.van_walls:
			var v=next-wall[0]
			if absf(v.x)<wall[1].x/2+1.23 and absf(v.z)<wall[1].z/2+1.89:
				next=position
				speed*=-.22
				lateral=0
				break
	if absf(next.x-route.mid(-next.z))>9.36:
		next.x=route.mid(-next.z)+signf(next.x-route.mid(-next.z))*9.32
		if edge<9.3 and absf(prev)>7:bump(5)
		heading=lerp_angle(heading,route.course(-next.z),dt*4.5)
		speed*=.97
	var dv=absf(speed-prev)
	if dv>3 and not handbrake:vibration=.12
	dy-=dt*15
	lift=maxf(0,lift+dy*dt)
	if lift<=0:dy=0
	next.y=route.hill(-next.z)+.045+lift
	position=next
	skid=move_toward(skid,0,dt)
	vibration=move_toward(vibration,0,dt*.45)
	kick=move_toward(kick,0,dt*.95)
	var pitch_goal=atan(grade)+clampf(a*.005+t.x/(mass*70.0),-.12,.154)+kick*.43
	var roll_goal=clampf(-speed*yaw_rate*.009-com.x*.22,-.245,.245)*maxf(1,com.y)
	if dirt:roll_goal+=.038*sin(s*3.5)
	pitch=lerpf(pitch,pitch_goal,dt*6)
	roll=lerpf(roll,roll_goal,dt*6.0)
	rotation=Vector3(pitch,heading,roll)
	for w in wheels:
		w[1].rotate_x(-speed*dt/.41)
		if w[0].position.z<0:w[0].rotation.y=steering*.47
	for lamp in brake_lamps:lamp.visible=braking
	for trail in dust:trail.emitting=absf(speed)>4 and (dirt or handbrake or boost)

func bump(cost):
	var damage=maxi(1,cost-spare*5)
	integrity=maxi(0,integrity-damage)
	vibration=.175
	kick=.19
	skid=.5
	speed*=.65
	dy=2.35
	return damage

func recover():
	var s=clampf(-position.z,0,route.finish-7)
	position=route.point(s,0,.045)
	heading=route.course(s)
	speed=0
	yaw_rate=0
	lateral=0
	roll=0
	lift=0
	kick=0
	pitch=atan(route.rise(s))
	rotation=Vector3(pitch,heading,0)

func park():
	speed=0
	boost=false
	yaw_rate=0
	lateral=0
	engine_on=false
	for trail in dust:trail.emitting=false
	for lamp in brake_lamps:lamp.visible=false
