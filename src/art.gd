extends RefCounted
# Shared low-poly primitives. Static geometry is instanced by colour and shape.
var mats={}
var cube=BoxMesh.new()
var shapes={}
var font=SystemFont.new()

func _init():
	font.font_names=PackedStringArray(["Microsoft YaHei UI","Microsoft YaHei","Noto Sans CJK SC","PingFang SC","WenQuanYi Micro Hei","Arial"])
	font.font_weight=700

func mat(c):
	if not mats.has(c):
		var m=StandardMaterial3D.new()
		m.albedo_color=Color(c)
		m.roughness=0.88
		if m.albedo_color.a<1: m.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
		mats[c]=m
	return mats[c]

func group(p,at=Vector3.ZERO):
	var n=Node3D.new()
	p.add_child(n)
	n.position=at
	return n

func mesh(p,at,sc,obj,c,rot=Vector3.ZERO):
	var m=MeshInstance3D.new()
	m.mesh=obj
	m.material_override=mat(c)
	p.add_child(m)
	m.position=at
	m.rotation_degrees=rot
	m.scale=sc
	return m

func box(p,x,y,z,w,h,d,c,rx=0,ry=0,rz=0):
	return mesh(p,Vector3(x,y,z),Vector3(w,h,d),cube,c,Vector3(rx,ry,rz))

func cyl(p,x,y,z,r,h,c,rx=0,ry=0,rz=0,sides=12,ratio=1.0):
	var key=Vector2(sides,ratio)
	if not shapes.has(key):
		var s=CylinderMesh.new()
		s.height=1.0
		s.bottom_radius=1.0
		s.top_radius=ratio
		s.radial_segments=sides
		s.rings=0
		shapes[key]=s
	return mesh(p,Vector3(x,y,z),Vector3(r,h,r),shapes[key],c,Vector3(rx,ry,rz))

func beam(p,a,b,w,c):
	var n=mesh(p,(a+b)*0.5,Vector3(w,a.distance_to(b),w),cube,c)
	n.quaternion=Quaternion(Vector3.UP,(b-a).normalized())
	return n

func text(p,txt,x,y,z,size,c="fff2c6",ry=0):
	var l=Label3D.new()
	l.text=txt
	l.font=font
	l.font_size=72
	l.outline_size=0
	l.pixel_size=size/72.0
	l.modulate=Color(c)
	l.position=Vector3(x,y,z)
	l.rotation_degrees.y=ry
	l.double_sided=false
	p.add_child(l)
	return l

func collider(p,at,sz):
	var col=CollisionShape3D.new()
	var shape=BoxShape3D.new()
	shape.size=sz
	col.shape=shape
	p.add_child(col)
	col.position=at
	return col

func solid(p,pos,size):
	var n=StaticBody3D.new()
	p.add_child(n)
	n.position=pos
	collider(n,Vector3.ZERO,size)
	return n

func batch(p):
	if "--bake" in OS.get_cmdline_user_args():return
	var sets={}
	for m in p.get_children():
		if not m is MeshInstance3D: continue
		var key=str(m.mesh.get_instance_id())+"-"+str(m.material_override.get_instance_id())
		if not sets.has(key): sets[key]=[]
		sets[key].append(m)
	for arr in sets.values():
		if arr.size()<3: continue
		var mm=MultiMesh.new()
		mm.transform_format=MultiMesh.TRANSFORM_3D
		mm.mesh=arr[0].mesh
		mm.instance_count=arr.size()
		var ins=MultiMeshInstance3D.new()
		ins.material_override=arr[0].material_override
		ins.multimesh=mm
		p.add_child(ins)
		for i in arr.size():
			mm.set_instance_transform(i,arr[i].transform)
			arr[i].free()

func van(p):
	var chassis=group(p)
	var teal="218c89"
	var light="ffebbe"
	var dark="243438"
	var glass="214756"
	box(chassis,0,.49,0,1.92,.24,4.26,dark)
	box(chassis,0,.99,0,2.04,.83,4.35,teal)
	box(chassis,0,1.78,.07,2.0,.84,4.14,light)
	box(chassis,0,2.21,.07,2.08,.13,4.29,light)
	box(chassis,0,2.29,.09,1.9,.06,4.04,"f8dba3")
	box(chassis,0,1.8,-2.017,1.85,.655,.05,glass,-3)
	box(chassis,0,1.04,-2.195,1.08,.37,.09,dark)
	for i in range(3):
		box(chassis,0,.93+i*.098,-2.255,1,.033,.035,"99a69c")
	for side in [-1,1]:
		var x=side*1.022
		for i in range(3):
			box(chassis,x*.986,1.79,-1.32+1.34*i,.043,.62,1.19,glass)
			box(chassis,x*.992,2.04,-1.32+1.34*i,.041,.065,1.17,"39616a")
		box(chassis,x,1.345,0,.018,.095,4.35,"f49a35")
		box(chassis,x,1.245,0,.02,.045,4.35,light)
		box(chassis,x,.72,0,.03,.07,4.35,"166268")
		box(chassis,x,1.15,-.89,.07,.07,.22,dark)
		box(chassis,x,1.25,-.65,.027,1.18,.027,"18525a")
		box(chassis,side*1.12,1.66,-1.82,.25,.07,.09,dark)
		box(chassis,side*1.26,1.72,-1.82,.12,.29,.18,dark)
		box(chassis,side*.47,1.8,2.16,.84,.58,.045,glass)
		box(chassis,side*.48,2.02,2.19,.8,.055,.01,"46686d")
		box(chassis,side*.899,.98,2.203,.165,.4,.07,"932d26")
		box(chassis,side*.899,1.11,2.24,.132,.11,.015,"ff9941")
		box(chassis,side*.77,1.045,-2.19,.32,.26,.1,"ffe194")
		box(chassis,side*.77,1.29,-2.19,.32,.09,.09,"fa7d28")
		for z in [-1.37,1.37]:
			box(chassis,x,.76,z,.085,.185,.99,dark)
			box(chassis,x,.77,z,.09,.067,1.02,"52706a")
			box(chassis,side*.83,2.38,z,.08,.16,.09,dark)
			box(chassis,0,2.46,z,1.84,.065,.09,dark)
		box(chassis,.84*side,2.48,0,.085,.09,3.56,dark)
	for z in [-2.225,2.225]:box(chassis,0,.61,z,2.18,.2,.195,dark)
	box(chassis,0,1.336,2.181,2.04,.12,.038,"ef9530")
	box(chassis,0,1.38,2.196,.034,1.52,.05,dark)
	box(chassis,.16,1.22,2.216,.195,.064,.06,dark)
	box(chassis,0,.867,2.218,.58,.21,.048,"fdb738")
	text(chassis,"SR · 077",0,.873,2.25,.117,dark)
	box(chassis,0,2.183,2.22,.39,.069,.04,"ad2f26")
	box(chassis,-.76,.37,2.135,.15,.13,.34,dark)
	for i in range(4):
		box(chassis,-.9+.105*i,.63,2.327,.049,.13,.017,"ec9736",0,0,-20)
	batch(chassis)
	var wheels=[]
	for z in [-1.37,1.37]:
		for s in [-1,1]:
			var hub=group(p,Vector3(s*1.0,.41,z))
			var wheel=group(hub)
			tire(wheel,s)
			wheels.append([hub,wheel])
	return wheels

func tire(wheel,s=1):
	cyl(wheel,0,0,0,.41,.29,"1b2528",0,0,90,16)
	cyl(wheel,s*.149,0,0,.245,.025,"b7bdb0",0,0,90)
	cyl(wheel,s*.169,0,0,.152,.036,"3c5454",0,0,90)
	cyl(wheel,s*.19,0,0,.089,.039,"ed9b37",0,0,90,6)
	for i in 6:box(wheel,s*.172,.197*sin(i*PI/3),.197*cos(i*PI/3),.026,.045,.045,"314443")
	batch(wheel)

func part(p,kind):
	var gray="364850"
	var ivory="f5e8c5"
	match kind:
		"fan":
			var fan=preload("res://assets/fan.glb").instantiate()
			p.add_child(fan)
			fan.position.y=-.415
			var coat=StandardMaterial3D.new()
			coat.vertex_color_use_as_albedo=true
			coat.vertex_color_is_srgb=false
			coat.roughness=.8
			for sub in fan.find_children("*","MeshInstance3D",true,false):
				sub.material_override=coat
			return fan.find_child("Rotor",true,false)
		"battery":
			box(p,0,0,0,.64,.41,.41,gray)
			box(p,0,.17,0,.67,.11,.45,"eb9d25")
			for s in [-1,1]: cyl(p,s*.205,.246,0,.048,.073,"ea5131" if s==1 else "111e28")
			box(p,0,-.024,.211,.42,.18,.014,"ffcf4b")
			text(p,"+  48V  –",0,-.012,.224,.088,gray)
		"ice","fridge":
			var h=1.5 if kind=="fridge" else .78
			box(p,0,0,0,1.19 if kind=="ice" else .82,h,.77,"66afca" if kind=="ice" else "b5dac9")
			box(p,0,h*.38,0,1.22 if kind=="ice" else .85,h*.24,.8,ivory)
			box(p,0,h*.244,0,1.22 if kind=="ice" else .85,.044,.8,gray)
			if kind=="ice":
				for x in [-.45,.45]:
					box(p,x,0,0,.07,h+.04,.818,"da6a22")
				text(p,"冰   ICE",0,-.04,.397,.174,"fff8db")
			else:box(p,-.29,0,.42,.058,.4,.07,gray)
		"wheel":tire(p)
		"board":
			for i in [-1,0,1]: box(p,0,.15*i,0,1.67,.138,.124,"ca7844" if i else "edaa66")
			for x in [-.56,.56]:box(p,x,0,.087,.13,.45,.052,"754d37")
		"fuel":
			box(p,0,0,0,.46,.57,.32,"c6432a")
			box(p,0,.304,0,.3,.11,.12,gray)
			for r in [-45,45]:box(p,0,0,.164,.061,.491,.033,"eb6b41",0,0,r)
			cyl(p,.18,.31,0,.078,.064,"ffba3a")
		"generator":
			box(p,0,0,0,.88,.59,.65,"c64e23")
			box(p,0,.23,0,.85,.158,.66,"f6b33a")
			for s in [-1,1]:
				box(p,s*.39,0,0,.09,.74,.76,gray)
			for i in range(5): box(p,0,-.19+i*.064,.34,.46,.031,.04,gray)
	batch(p)
	return null
