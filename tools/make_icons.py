import zlib,struct,math,os
def png(path,size,pixels):
 raw=b''.join(b'\0'+bytes(pixels[y*size*4:(y+1)*size*4]) for y in range(size))
 def chunk(t,d): return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
 data=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',size,size,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b'')
 open(path,'wb').write(data)
def render(size):
 SS=3;N=size*SS;px=bytearray(N*N*4)
 def put(x,y,c):
  if 0<=x<N and 0<=y<N:
   i=(y*N+x)*4;px[i:i+4]=bytes(c)
 for y in range(N):
  for x in range(N):
   u,v=x/N,y/N
   # rounded square bg gradient forest green
   r=.22;dx=max(abs(u-.5)-(.5-r),0);dy=max(abs(v-.5)-(.5-r),0)
   if dx*dx+dy*dy>r*r: continue
   g=int(88+40*(1-v));c=(38,g,66,255)
   # progress ring
   d=math.hypot(u-.5,v-.5);ang=(math.atan2(v-.5,u-.5)+math.pi/2)%(2*math.pi)
   if .335<d<.395:
    c=(240,160,60,255) if ang<4.4 else (120,175,140,255)
   # leaf: rotated ellipse upper right of center
   lx,ly=u-.56,v-.40;rx=lx*math.cos(-.7)-ly*math.sin(-.7);ry=lx*math.sin(-.7)+ly*math.cos(-.7)
   if abs(rx)<.16 and abs(ry)<.075*(1-(rx/.16)**2)**.6: c=(150,220,165,255)
   if abs(ry)<.008 and -.15<rx<.15: c=(38,90,60,255)
   # dumbbell bar + plates
   if .30<u<.70 and .575<v<.625: c=(255,255,255,255)
   for a,b in [(0.24,0.32),(0.68,0.76)]:
    if a<u<b and .50<v<.70: c=(255,255,255,255)
   for a,b in [(0.17,0.235),(0.765,0.83)]:
    if a<u<b and .535<v<.665: c=(240,160,60,255)
   put(x,y,c)
 # downsample
 out=bytearray(size*size*4)
 for y in range(size):
  for x in range(size):
   acc=[0,0,0,0]
   for dy in range(SS):
    for dx in range(SS):
     i=((y*SS+dy)*N+x*SS+dx)*4
     for k in range(4):acc[k]+=px[i+k]
   j=(y*size+x)*4
   for k in range(4):out[j+k]=acc[k]//(SS*SS)
 return out
os.makedirs('icons',exist_ok=True)
for name,size in [('icon-192.png',192),('icon-512.png',512),('apple-touch-icon.png',180)]:
 png('icons/'+name,size,render(size));print(name,size)
