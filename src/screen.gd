extends Control

const DARK=Color("12282c")
const GLASS=Color("10252bef")
const PAPER=Color("fff5d8")
const GOLD=Color("ffc339")
const MINT=Color("6bf2c8")
const RED=Color("ff7543")
const DIM=Color("b1c9bf")
var g
var font
var buttons=[]
var W
var H

func init(game):
	g=game
	font=g.art.font
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter=Control.MOUSE_FILTER_IGNORE

func rect(x,y,w,h,c):
	draw_rect(Rect2(x,y,w,h),c)
func words(t,x,y,sz=22,c=PAPER,align=0,outline=0):
	var width=font.get_string_size(str(t),HORIZONTAL_ALIGNMENT_LEFT,-1,sz).x
	var pos=Vector2(roundf(x-width*align),y)
	if outline:draw_string_outline(font,pos,str(t),HORIZONTAL_ALIGNMENT_LEFT,-1,sz,outline,DARK)
	draw_string(font,pos,str(t),HORIZONTAL_ALIGNMENT_LEFT,-1,sz,c)
func panel(x,y,w,h,col=GLASS):
	draw_colored_polygon(PackedVector2Array([Vector2(x,y),Vector2(x+w-14,y),Vector2(x+w,y+14),Vector2(x+w,y+h),Vector2(x+12,y+h),Vector2(x,y+h-12)]),col)
func stripe(x,y,w,col=GOLD):
	var n=int(w/15)
	for i in n:
		var u=x+15*i
		draw_colored_polygon(PackedVector2Array([Vector2(u,y),Vector2(u+9,y),Vector2(u+4,y+10),Vector2(u-5,y+10)]),col)

func button(x,y,w,label,action,primary=false):
	var area=Rect2(x,y,w,55)
	buttons.append([area,action])
	var hover=area.has_point(get_local_mouse_position())
	var bg=(PAPER if hover else GOLD) if primary else (Color("446267") if hover else Color("30484a"))
	panel(x,y,w,55,bg)
	words(label,x+w*.5,y+36,22,DARK if primary else PAPER,.5)

func click(pos):
	for pair in buttons:
		if pair[0].has_point(pos):
			match pair[1]:
				"start":g.start()
				"back":g.pause()
				"restart":g.restart()
				"next":g.restart(true)
				"end":get_tree().quit()
			return

func _draw():
	if not is_instance_valid(g) or not is_instance_valid(g.van):return
	W=size.x
	H=size.y
	buttons.clear()
	match g.state:
		"menu":title()
		"walk","drive":playing()
		"done","pause":overlay()

func title():
	var y=H*.5-257
	for i in 66:
		rect(0,0,W*(.16+.009*i),H,Color(0.018,.065,.084,.026))
	stripe(82,y,110)
	words("77 号公路    /    运输队",209,y+11,18,GOLD)
	words("这破车",74,y+125,101,PAPER,0,4)
	words("还能开",74,y+228,101,GOLD,0,4)
	words("S T I L L    R U N S",84,y+272,25,PAPER)
	words("废弃加油站   /   第一单",84,y+334,22,GOLD)
	words("用一辆破面包车，把冰送到山顶。",84,y+373,23,PAPER)
	button(82,y+425,260,"开始送货    ↵","start",true)
	button(356,y+425,112,"退出","end")
	words("单人试玩版  0.1.0       ·       F11  全屏",83,H-35,17,PAPER)
	if g.best>0:words("最快用时   %.1f 秒"%g.best,W-46,H-36,19,PAPER,1,4)

func playing():
	var van=g.van
	var walk=g.state=="walk"
	var x=W*.5
	var y=H*.5
	panel(31,28,345,106)
	rect(31,28,6,75,GOLD)
	words("运单  0%d   /   送冰上山"%(g.order+1),53,64,24)
	words("冷藏箱  %d%%   ·   距终点 %d m"%[van.integrity,maxi(0,roundi(g.map.finish+van.position.z))],53,100,18,MINT)
	rect(53,115,292,5,Color("425756"))
	rect(53,115,292*clampf(-van.position.z/g.map.finish,0,1),5,GOLD)
	panel(W-302,28,271,65)
	words("%.1f s"%g.timer if g.begun else "发车后计时",W-278,69,21)
	words("零件  %02d"%g.tokens,W-51,69,19,GOLD,1)
	if walk:
		var cross=MINT if not g.focus.is_empty() or g.snap.get("ok",false) else PAPER
		draw_arc(Vector2(x,y),7,0,TAU,24,DARK,3,true)
		draw_arc(Vector2(x,y),6,0,TAU,24,cross,2,true)
		draw_circle(Vector2(x,y),1.7,cross)
		if g.hint!="":
			var w=clampf(g.hint.length()*20+56,200,510)
			panel(x-w*.5,y+42,w,49)
			words(g.hint,x,y+74,20,cross,.5)
		if not g.held.is_empty():
			var p=g.held
			panel(31,H-188,411,89)
			words("手持    "+g.ITEMS[p.kind][0]+"   "+str(p.kg)+" kg",52,H-151,23,GOLD)
			words(g.ITEMS[p.kind][3],52,H-119,17)
		elif not g.begun:
			marker(g.van.global_position+Vector3(0,3.97,0),"F  面包车",PAPER)
			for p in g.loose:
				if p.kind in ["fan","battery"] and p.body.position.z>1.8:
					marker(p.body.position+Vector3.UP*.86,g.ITEMS[p.kind][0],GOLD)
		panel(31,H-82,787,54)
		words("WASD  移动     Shift  跑     E  拿取 / 焊接     Q  旋转     左键  投掷     右键  放下     F  上车",50,H-47,18)
		panel(W-330,H-83,299,55)
		words("风扇 ×%d    ·    载重 %d kg"%[van.fans,van.load_kg],W-180,H-47,19,GOLD,.5)
	else:
		panel(31,H-184,307,156)
		words(str(roundi(absf(van.speed)*3.6)),51,H-94,63)
		words("km/h",191,H-96,20,DIM)
		words(("R" if van.speed<-.15 else "D"),W*0+304,H-99,26,GOLD,1)
		words("风扇 ×%d"%van.fans,53,H-64,17,MINT if van.boost else PAPER)
		words("电量 %d / %d"%[int(van.charge),int(van.capacity)],316,H-64,16,GOLD,1)
		rect(53,H-51,261,8,Color("46646a"))
		rect(53,H-51,261*van.charge/van.capacity,8,MINT if van.boost else GOLD)
		panel(W-436,H-116,405,88)
		words("WASD  驾驶     Shift  刹车     空格  风扇",W-414,H-80,18)
		words("C  视角      R  扶正      F  下车      Esc  暂停",W-414,H-49,17,DIM)
		var s=-van.position.z
		var goal=g.map.point(minf(s+27,g.map.finish),0,1.7)
		if absf(wrapf(van.heading-g.map.course(s),-PI,PI))>1.2:words("前进方向反了   ·   R 回正",x,98,23,GOLD,.5,6)
		if van.boost:
			words("风扇助推",x,H-72,25,MINT,.5,5)
			for i in 14:
				var off=Vector2(cos(i*2.399),sin(i*2.399))
				off.y*=.6
				draw_line(Vector2(x,y)+off*(550+sin(i+g.world_time*14)*78),Vector2(x,y)+off*841,Color(1,.97,.73,.44),2,true)
	if g.tip_time>0:
		var w=maxf(270,g.tip.length()*21+52)
		panel(x-w/2,148,w,48,Color("13272cef"))
		words(g.tip,x,180,20,GOLD,.5)

func marker(loc,txt,c):
	if g.cam.is_position_behind(loc):return
	var v=g.cam.unproject_position(loc)
	if v.y<88 or v.y>H-90 or v.x<66 or v.x>W-66:return
	if v.distance_to(size*.5)<70:v.y-=68
	words(txt,v.x,v.y,19,c,.5,5)
	words("▼",v.x,v.y+21,15,c,.5,4)

func overlay():
	rect(0,0,W,H,Color(.03,.08,.10,.55))
	var x=W*.5-310
	var y=H*.5-233
	panel(x,y,620,466,Color("10272afc"))
	stripe(x+39,y+32,85)
	words("77 号公路   /   运输队",x+145,y+43,16,GOLD)
	if g.state=="pause":
		words("路边歇一会",x+38,y+111,43)
		words("步行    E 拿起或拆下零件，瞄准车身再按 E 焊接。",x+40,y+165,19)
		words("改装    Q 转 45°，风扇朝车尾吹，侧装时注意转向。",x+40,y+207,19)
		words("驾驶    空格助推，Shift 刹车，按住鼠标右键环顾。",x+40,y+249,19)
		words("救援    R 回公路或回到车旁，F11 切换全屏。",x+40,y+291,19)
		words("奖励    躲开路障保住冰块，沿路收集金色零件。",x+40,y+333,19,MINT)
		button(x+39,y+375,202,"继续   Esc","back",true)
		button(x+252,y+375,183,"重新发车","restart")
		button(x+446,y+375,134,"退出","end")
	else:
		words("冰块签收！" if g.van.integrity>60 else "签收了一箱冰水",x+39,y+108,40)
		words("+%d"%g.score,x+580,y+111,48,GOLD,1)
		words("送达用时   %.1f 秒       货物完好   %d%%"%[g.timer,g.van.integrity],x+40,y+166,23)
		words("运费与货况   %d      零件   +%d"%[240+g.van.integrity*3,g.tokens*15],x+40,y+212,20,MINT)
		words("时效奖   +%d      捎货   +%d"%[int(maxf(0,66-g.timer)*5),g.van.bonus],x+40,y+250,20,MINT)
		words("本次累计   %d      历史最高单   %d"%[g.earned,g.record],x+40,y+302,20)
		words("再跑一趟，试试另一种装法。",x+40,y+341,18,DIM)
		button(x+39,y+375,202,"下一单   ↵","next",true)
		button(x+252,y+375,183,"重跑本单","restart")
		button(x+446,y+375,134,"退出","end")
