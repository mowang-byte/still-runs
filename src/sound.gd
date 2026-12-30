extends Node

var bank={}
var motor
var fan

func _ready():
	var rng=RandomNumberGenerator.new()
	rng.seed=82
	for kind in ["engine","fan","coin","pick","weld","crash","win","ready"]:
		var loop=kind in ["engine","fan"]
		var length=1.0 if loop else (.18 if kind in ["coin","pick"] else .48)
		var size=int(22050*length)
		var pcm=PackedByteArray()
		pcm.resize(size*2)
		var filtered=0.0
		for i in size:
			var t=i/22050.0
			var noise=rng.randf_range(-1.0,1.0)
			filtered=lerpf(filtered,noise,.26)
			var v=0.0
			match kind:
				"engine":v=.46*sin(TAU*49*t)+.16*sin(TAU*98*t)+.21*sin(TAU*74*t)+filtered*.44
				"fan":v=filtered*.6+sin(TAU*262*t)*.1+sin(TAU*131*t)*.16
				"pick":v=.64*sin(TAU*t*(240-500*t))
				"coin":v=sin(TAU*t*895)*.34+sin(TAU*t*1798)*.2
				"weld":v=noise*.58*pow(cos(85*t),4)+sin(810*t)*.19
				"ready":v=.42*sin(TAU*t*(105+160*t))+.14*filtered
				"crash":v=filtered*.95+sin(TAU*t*(81-106*t))*.52
				"win":v=.55*sin(TAU*t*(286+490*t))
			if not loop:v*=minf(1,t*400)*pow(1.0-float(i)/size,2)
			pcm.encode_s16(i*2,int(clampf(v,-1,1)*26000))
		var stream=AudioStreamWAV.new()
		stream.format=AudioStreamWAV.FORMAT_16_BITS
		stream.mix_rate=22050
		stream.data=pcm
		if loop:
			stream.loop_mode=AudioStreamWAV.LOOP_FORWARD
			stream.loop_end=size
		bank[kind]=stream
	motor=voice("engine",-60)
	fan=voice("fan",-60)
func voice(kind,volume):
	var p=AudioStreamPlayer.new()
	add_child(p)
	p.stream=bank[kind]
	p.volume_db=volume
	p.play()
	return p
func play_fx(kind):
	var p=voice(kind,-8)
	p.finished.connect(p.queue_free)
func engine(v,on,boost):
	motor.pitch_scale=.9+absf(v)*.065
	motor.volume_db=-21 if on else -75
	fan.volume_db=-15 if on and boost else -75
