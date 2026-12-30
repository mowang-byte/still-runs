extends SceneTree
# Transfer the same station, props and vehicles to the lightweight WebGL client.
var g

func _initialize():call_deferred("export_world")
func raw(v):return roundi(v*10000.0)*.0001
func vec(v):return [raw(v.x),raw(v.y),raw(v.z)]
func snapshot(parent,skip=[]):
	var items=[]
	walk(parent,Transform3D.IDENTITY,items,skip)
	return items
func add_shape(items,t,m,c):
	var kind=0
	if m is CylinderMesh:
		kind=m.radial_segments
	else:
		if not m is BoxMesh:return
	var row=[kind,c.to_html(false)]+vec(t.basis.x)+vec(t.basis.y)+vec(t.basis.z)+vec(t.origin)
	if kind:row.append(raw(m.top_radius))
	items.append(row)
func walk(node,t,items,skip):
	for n in node.get_children():
		if n in skip or not n is Node3D:continue
		var m=t*n.transform
		if n is MultiMeshInstance3D:
			var inst=n.multimesh
			for i in inst.instance_count:
				add_shape(items,m*inst.get_instance_transform(i),inst.mesh,n.material_override.albedo_color)
		elif n is Label3D:
			items.append([-1,n.modulate.to_html(false)]+vec(m.basis.x)+vec(m.basis.y)+vec(m.basis.z)+vec(m.origin)+[n.text,raw(n.pixel_size*72)])
		elif n is MeshInstance3D and n.visible and n.material_override:
			add_shape(items,m,n.mesh,n.material_override.albedo_color)
		else:walk(n,m,items,skip)
func export_world():
	g=load("res://main.tscn").instantiate()
	root.add_child(g)
	g.set_physics_process(false)
	var map=g.map
	var skip=map.obstacles+map.loot+map.windmills
	var car_skip=g.van.brake_lamps.duplicate()
	for pair in g.van.wheels:car_skip.append(pair[0])
	var obj={
		"land":snapshot(map,skip),
		"van":snapshot(g.van,car_skip),
		"wheel":snapshot(g.van.wheels[1][1]),
		"barrier":snapshot(map.obstacles[0]),
		"turbine":snapshot(map.windmills[0]),
		"coin":snapshot(map.loot[0]),
		"turbines":map.windmills.map(func(n):return vec(n.global_position)),
		"obstacles":map.obstacles.map(func(n):return vec(n.global_position)),
		"loot":map.loot.map(func(n):return vec(n.global_position)),
		"walls":map.van_walls.map(func(w):return [vec(w[0]),vec(w[1])]),
		"items":{},"places":[]
	}
	for p in g.loose+g.parts:
		var it=g.ITEMS[p.kind]
		obj.items[p.kind]=[it[0],it[1],vec(it[2]),it[3],snapshot(p.visual) if p.kind!="fan" else []]
		obj.places.append([p.kind]+vec(p.body.position))
	var f=FileAccess.open("res://web/scene.json",FileAccess.WRITE)
	f.store_string(JSON.stringify(obj))
	f.close()
	print("Exported primitives ",obj.land.size())
	for i in 5:await process_frame
	quit()
