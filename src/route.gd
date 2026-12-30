extends Node3D

var a
var rng=RandomNumberGenerator.new()
var obstacles=[]
var loot=[]
var finish=345.0
var run=0
var van_walls=[]
var windmills=[]
var clay="bc5b3c"
var dark="273a3e"
var cream="ffebbd"

func mid(s):
	var curve=18.0*smoothstep(46.0,117.0,s)-33.0*smoothstep(135.0,218.0,s)+16.0*smoothstep(231.0,316.0,s)
	return curve*([1.0,-1.12,1.28][run%3])
func hill(s):
	return 5.0*smoothstep(33.0,81.0,s)+22.0*smoothstep(96.0,194.0,s)-9.0*smoothstep(202.0,259.0,s)+14.0*smoothstep(265.0,329.0,s)
func rise(s):
	return (hill(s+1)-hill(s-1))*.5
func course(s):
	return -atan((mid(s+1)-mid(s-1))*.5)
func point(s,dx=0.0,h=0.0):
	return Vector3(mid(s)+dx,hill(s)+h,-s)

func make(art,order):
	a=art
	run=order
	rng.seed=57+order*31
	var env=WorldEnvironment.new()
	var e=Environment.new()
	e.background_mode=Environment.BG_SKY
	var sky=Sky.new()
	var sk=ProceduralSkyMaterial.new()
	sk.sky_top_color=Color("2357a1")
	sk.sky_horizon_color=Color("ffe4b6")
	sk.sky_curve=.17
	sk.ground_horizon_color=Color("ffd89b")
	sk.ground_bottom_color=Color("dd945c")
	sky.sky_material=sk
	e.sky=sky
	e.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color=Color("e6ebff")
	e.ambient_light_energy=.46
	e.fog_enabled=true
	e.fog_light_color=Color("f3d5af")
	e.fog_density=.0022
	e.fog_sun_scatter=.1
	env.environment=e
	add_child(env)
	var sun=DirectionalLight3D.new()
	sun.rotation_degrees=Vector3(-39,-38,0)
	sun.light_color=Color("ffebc6")
	sun.light_energy=.72
	sun.shadow_enabled=true
	sun.directional_shadow_max_distance=80
	sun.shadow_bias=.045
	add_child(sun)
	var fill=DirectionalLight3D.new()
	fill.rotation_degrees=Vector3(-38,147,0)
	fill.light_color=Color("c1defc")
	fill.light_energy=.135
	add_child(fill)
	ground()
	station()
	scenery()
	for k in 3:
		var s=70+104*k
		for j in 4:
			var loc=point(s+j*5,(-2 if k%2==0 else 2)*(-1 if run%2 else 1),1.18)
			var token=a.group(self,loc)
			a.cyl(token,0,0,0,.43,.14,"f99b20",90,0,0,8)
			a.cyl(token,0,0,0,.327,.16,"ffdd4b",90,0,0,8)
			a.box(token,0,0,0,.12,.4,.19,"c46918")
			loot.append(token)
	for s in [52,105,144,170,208,248,300]:
		var side=1 if (int(s)%3==0) else -1
		if run%2:side*=-1
		barrier(s,side*rng.randf_range(2.55,4.1))
	if run>0:
		for s in [85,122,197,225,265,316]:
			barrier(s,1.6 if (s%2==0) else -1.9)
	for s in [38,93,188,263,325]:
		for sign_x in [-1,1]:
			signpost(s,sign_x)
	finish_gate()

func strip(l,r,h,c,road=true):
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for s in range(-52,470,2):
		var x=mid(s) if road else 0
		var xx=mid(s+2) if road else 0
		var y=hill(s)+h
		var yy=hill(s+2)+h
		var p=[Vector3(x+l,y,-s),Vector3(xx+l,yy,-s-2),Vector3(xx+r,yy,-s-2),Vector3(x+r,y,-s)]
		for i in [0,1,2,0,2,3]:st.add_vertex(p[i])
	st.generate_normals()
	var m=MeshInstance3D.new()
	m.mesh=st.commit()
	m.material_override=a.mat(c)
	add_child(m)
	if not road:m.create_trimesh_collision()

func ground():
	strip(-145,145,-.055,"e1a563",false)
	strip(-6.9,6.9,-.026,"ba784d")
	strip(-6.1,6.1,0,"545557")
	for x in [-5.8,5.65]:
		strip(x,x+.15,.014,"f4d39a")
	var g=a.group(self)
	for s in range(10,393,8):
		var p=point(s,0,.025)
		a.box(g,p.x,p.y,p.z,.156,.023,3.7,"ffbc45",rad_to_deg(atan(rise(s))),rad_to_deg(course(s)))
		for side in [-1,1]:
			var x=p.x+side*6.7
			a.box(g,x,p.y+.42,p.z,.14,.97,.17,cream)
			a.box(g,x,p.y+.73,p.z,.145,.18,.18,"f07425")
			if s%24==10:
				a.box(g,x+side*4.4,p.y+3.75,p.z,.23,7.8,.23,"81472f")
				a.box(g,x+side*4.4,p.y+7.08,p.z,2.7,.16,.21,"683f32")
				if s>10:
					var old=point(s-24,side*11.1,7.25)
					var end=point(s,side*11.1,7.25)
					var low=(old+end)*.5-Vector3.UP*.68
					a.beam(g,old,low,.042,dark)
					a.beam(g,low,end,.042,dark)
	a.batch(g)

func wall(g,pos,sz,c):
	a.box(g,pos.x,pos.y,pos.z,sz.x,sz.y,sz.z,c)
	a.solid(self,pos,sz)
	van_walls.append([pos,sz])

func station():
	var g=a.group(self)
	a.box(g,0,-.044,3,34,.071,26,"ba9b7d")
	for k in range(-4,5):
		a.box(g,k*3.75,-.012,3,.025,.012,25,"785e50")
	for side in [-1,1]:
		var x=side*11
		wall(g,Vector3(x,2.2,-2),Vector3(8,4.5,10),"d39157" if side<0 else "d9b47e")
		a.box(g,x,4.6,-2,8.5,.44,10.6,"973d2d")
		a.box(g,x,4.94,-2,8.9,.32,10.95,"d45c34")
		a.box(g,x,4.18,3.09,7.85,.86,.14,dark)
		a.text(g,"公 路 补 给 站" if side<0 else "老 周 修 理 厂",x,4.17,3.18,.52)
		for f in [-1,1]:
			a.box(g,x+f*1.8,1.77,3.05,3.1,2.97,.093,"45575a")
			for j in 6:a.box(g,x+f*1.8,.48+j*.51,3.12,3.02,.044,.05,"78877f")
		var xx=x-4.1*side
		for z in [-4,-1,2]:
			a.box(g,xx,2.24,z,.23,2.0,2.36,"33515a")
			a.box(g,xx-.12*side,2.84,z,.04,.09,2.36,"e0b275")
		a.box(g,xx,3.77,-2,1.1,.25,10.1,"c8592f")
		for z in [-8,4]:
			wall(g,Vector3(side*4.72,2.7,z),Vector3(.31,5.4,.31),cream)
			a.box(g,side*4.72,.68,z,.38,1.36,.39,"ae3e26")
		for z in [-4,0]:
			var px=side*4.88
			wall(g,Vector3(px,.75,z),Vector3(.75,1.5,.84),"b4472a")
			a.box(g,px,1.53,z,.83,.91,.9,cream)
			a.box(g,px-side*.424,1.62,z,.045,.38,.63,dark)
			a.box(g,px,2.02,z,.86,.113,.95,"cd4f2d")
			a.box(g,px+.41*side,1,z+.5,.12,1.65,.13,dark)
	# Separate awnings keep the chase camera clear of the roof.
	for side in [-1,1]:
		var x=side*5.1
		a.box(g,x,5.41,-2,3.5,.33,14.1,cream)
		a.box(g,x,5.76,-2,3.55,.42,14.18,"d24526")
		a.box(g,x,6,-2,3.56,.105,14.19,"ffa428")
		a.box(g,x,5.28,-2,.31,.15,11,"fffdd3")
	# Service counter and striped working bays.
	for x in [-2.96,2.96]:
		a.box(g,x,.009,2,.095,.02,5.85,"ffcc54")
	for x in [-2.16,2.16]:
		wall(g,Vector3(x,.29,2.45),Vector3(1.52,.58,1.12),"694635")
		a.box(g,x,.604,2.45,1.6,.089,1.21,"cf8a49")
		for j in [-1,1]:a.box(g,x+j*.58,.29,3.022,.12,.5,.027,"ae7445")
		for i in range(3):a.box(g,x-.2+i*.2,.31,3.034,.09,.28,.021,"ffc13d",0,0,-22)
	a.box(g,-6,6.2,-11,.35,12.4,.35,dark)
	a.box(g,-6,10,-11,5.6,2.55,.33,"fff1c5")
	a.box(g,-6,10,-10.81,5.24,2.24,.08,"bf4025")
	a.text(g,"77 号公路",-6,10,-10.71,.86)
	a.box(g,-6,8,-11,4.05,1.02,.21,dark)
	a.text(g,"汽 油  ·  修 理",-6,8,-10.85,.41)
	a.batch(g)

func barrier(s,dx):
	var g=a.group(self,point(s,dx))
	g.rotation=Vector3(atan(rise(s)),course(s),0)
	a.box(g,0,.71,0,3.4,.63,.25,"e65b25")
	for k in [-1,1]:a.box(g,k*1.18,.34,0,.18,.78,.63,dark)
	for k in range(-3,4):a.box(g,k*.47,.72,.14,.225,.6,.052,cream,0,0,-24)
	a.batch(g)
	obstacles.append(g)
	return g

func signpost(s,side):
	var g=a.group(self,point(s,6.83*side))
	g.rotation.y=course(s)
	a.box(g,0,1.32,0,.128,2.75,.13,dark)
	a.box(g,0,2.26,0,1.28,1.28,.14,"fbaa26",0,0,45)
	for k in [-1,1]: a.box(g,0,2.26+k*.17,.087,.68,.158,.045,dark,0,0,k*side*32)

func finish_gate():
	var g=a.group(self,point(finish))
	for x in [-6.4,6.4]:
		a.box(g,x,3.21,0,.42,6.47,.54,"16645e")
		for j in 6:a.box(g,x,j+.34,0,.44,.45,.56,cream)
	a.box(g,0,5.7,0,13.3,1.88,.55,"16534f")
	a.text(g,"山 顶 收 货 站",0,5.82,.31,.99)
	for i in 22:
		for j in 2:a.box(g,(i-10.5)*.57,.034,-.55*j,.57,.04,.55,cream if (i+j)%2==0 else dark)
	for side in [-1,1]:
		a.box(g,side*11,2,-8,8,4,15,"d28544")
		a.box(g,side*11,4.28,-8,8.6,.5,15.6,"af4127")
	a.batch(g)

func scenery():
	for n in 9:
		var g=a.group(self)
		for i in 76:
			var s=rng.randf_range(n*50-38,n*50+12)
			var f=rng.randf()
			var sign_x=rng.randf_range(-1,1)
			var dx=(1 if sign_x>0 else -1)*rng.randf_range(10 if s>10 else 20,53)
			var x=mid(s)+dx
			var y=hill(s)-.14
			if f<.19:
				var h=rng.randf_range(2,4.6)
				a.cyl(g,x,y+h*.43,-s,.26,h,"458165",0,0,0,6,.7)
				for j in [-1,1]:
					var zz=y+h*(.4+j*.092)
					a.box(g,x+j*.39,zz,-s,.74,.275,.3,"42765c")
					a.cyl(g,x+j*.69,zz+.32,-s,.168,.87,"619269",0,0,0,6,.7)
			elif f<.46:
				var r=rng.randf_range(.42,1.87)
				a.cyl(g,x,y,-s,r,r*1.44,"bc7047",12,19,0,6,.65)
			elif abs(dx)>30 and f>.78:
				var h=rng.randf_range(6,31)
				var r=rng.randf_range(6,14)
				a.cyl(g,x,y+h*.38,-s,r,h,"b55b3d",0,10,0,7,.62)
				a.cyl(g,x,y+h*.74,-s,r*.74,h*.18,"dd8350",0,10,0,7,.93)
				a.cyl(g,x,y+h*.9,-s,r*.676,h*.05,"f39e60",0,10,0,7,.93)
			else:
				for j in [-1,0,1]:a.box(g,x+.26*j,y+.28,-s,.22,.9,.22,"be8836",18,0,j*-27)
		for j in range(18):
			var s=n*50-28+j*2.77
			var dx=rng.randf_range(7.6,9.6)*(1 if j%2 else -1)
			if s>12:a.box(g,mid(s)+dx,hill(s),-s,.28,.24,.37,"bc7047",22,20)
		a.batch(g)
	for s in [62,144,246,306,392]:
		var g=a.group(self,point(s,-21 if s%3 else 21))
		a.cyl(g,0,7,0,.45,15,cream,0,0,0,8,.48)
		var wind=a.group(g,Vector3(0,14,0))
		for j in 3:
			var b=a.group(wind)
			b.rotation.z=j*TAU/3
			a.box(b,0,3,.46,.47,6,.12,"fff6d7")
			a.box(b,0,5.66,.463,.48,.66,.129,"d85a34")
		a.cyl(wind,0,0,.38,.62,.83,cream,90)
		windmills.append(wind)

func animate(dt,t):
	for w in windmills:w.rotation.z-=dt*.46
	for bit in loot:
		if bit.visible:
			bit.rotation.y=t*2.6
			bit.rotation.z=.12*sin(t*4+bit.position.z)
