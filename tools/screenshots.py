"""Prepares the app screenshots for the website: tools/screenshots.py <folder with home, shelf, page and tape.png>
It also cuts out a cassette reel as its own image, so the reels can turn on the page."""
import sys
import numpy as np
from PIL import Image, ImageFilter
R=sys.argv[1]+'/'; O='public/images/'
W=720
im=Image.open(R+'tape.png').convert('RGB'); a=np.asarray(im).astype(float)
yy,xx=np.mgrid[0:a.shape[0],0:a.shape[1]]
hubs=[(343,807),(737,807)]; r=104
# the wheel, taken from the right reel, its holes see-through
cx,cy=hubs[1]; s=r+4; box=a[cy-s:cy+s,cx-s:cx+s]; d=np.hypot(xx,yy)[:0]
yy2,xx2=np.mgrid[-s:s,-s:s]+.5; d=np.hypot(xx2,yy2)
lum=box.mean(2); al=np.clip(r-d,0,1); hole=np.clip((lum-50)/130,0,1)
al=np.where(d<49,al*hole,al)
rgb=box.copy(); m=(d<49)&(hole<1); rgb[m]=[236,233,226]
w=Image.fromarray(np.dstack([rgb,al*255]).round().astype('uint8'),'RGBA')
w.resize((round(2*s*W/1080),)*2,Image.LANCZOS).save(O+'wheel.webp',quality=92,method=6)
# the player without the teeth
for cx,cy in hubs:
    dd=np.hypot(xx+.5-cx,yy+.5-cy); inn=dd<52; dark=(dd<46)&(a.mean(2)<75)
    sm=np.zeros_like(a); wt=dark.astype(float)
    g=np.exp(-np.arange(-42,43)**2/(2*14**2)); g/=g.sum()
    def k(q):
        q=q[cy-90:cy+90,cx-90:cx+90]
        for ax in (0,1): q=np.apply_along_axis(np.convolve,ax,q,g,'same')
        return q
    n=k(wt)
    for c in range(3):
        p=k(a[...,c]*wt)/np.maximum(n,1e-6); sub=a[cy-90:cy+90,cx-90:cx+90,c]; i=inn[cy-90:cy+90,cx-90:cx+90]; sub[i]=p[i]
b=Image.fromarray(a.clip(0,255).astype('uint8'))
def put(i,n): i.convert('RGB').resize((W,1520),Image.LANCZOS).save(O+n,quality=84,method=6)
put(b,'tape.webp')
for n,f in [('home','home'),('shelf','shelf'),('page','page')]: put(Image.open(R+f+'.png'),n+'.webp')
