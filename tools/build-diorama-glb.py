"""Original Stack & Siege diorama meshes. Run with Blender 4.x:
   blender -b --python tools/build-diorama-glb.py
   Output: standard glTF 2.0 binary, one skinned mesh per creature,
   one mesh per animated architectural part. Shared atlas.jpg (external URI).
   Coordinates: Three.js/glTF, Y up, +Z forward. No runtime Blender dependency.
"""
import bpy, math, random, struct, json, os
import numpy as np
from mathutils import Vector
from math import sin,cos,pi,sqrt
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/models'; OUT.mkdir(exist_ok=True,parents=True)
R=random.Random(9203)
# tile IDs of the shared diffuse material atlas
SKIN,TROLL,IRON,BONE,LEATHER,CLOTH,SCALE,WING,STONE,ROCK,MOSS,ROOF,WOOD,GOLD,HUMAN,FUR=range(16)
WHITE=(1,1,1); DARK=(.19,.18,.16); TEAM=(.91,.91,.94); OCHRE=(1,.76,.35)
def norm(a): return a/max(float(np.linalg.norm(a)),1e-8)
def lerp(a,b,t): return np.array(a)*(1-t)+np.array(b)*t
def translate(p,c): return np.asarray(p)+np.asarray(c)
def raw(v,f): return (np.asarray(v,dtype=np.float32),np.asarray(f,dtype=np.int32))
def trans(m,c=(0,0,0),scale=(1,1,1),rot=0):
    v,f=m; v=v*np.array(scale); x,z=v[:,0].copy(),v[:,2].copy()
    v[:,0]=x*cos(rot)+z*sin(rot);v[:,2]=-x*sin(rot)+z*cos(rot)
    return raw(v+np.array(c),f)
# Smooth profiles; rings are perpendicular to the local path.
def sweep(rings,n=12,ruff=0,seed=1):
    rr=random.Random(seed); V=[];F=[]
    for i,(p,rx,rz) in enumerate(rings):
        p=np.array(p,dtype=float); a=np.array(rings[max(0,i-1)][0]);b=np.array(rings[min(len(rings)-1,i+1)][0])
        t=norm(b-a); ref=np.array([1.,0,0]) if abs(t[0])<.9 else np.array([0.,0,1.]); u=norm(ref-t*np.dot(ref,t)); v=np.cross(u,t)
        for j in range(n):
            angle=2*pi*j/n; wob=1+ruff*(sin(angle*3+i*1.14)+.4*sin(angle*5+i*2.7+seed))
            V.append(p+wob*(u*cos(angle)*rx+v*sin(angle)*rz))
    for i in range(len(rings)-1):
        for j in range(n):
            a=i*n+j;b=i*n+(j+1)%n;c=a+n;d=b+n
            F.extend([(a,c,b),(b,c,d)])
    V.extend([rings[0][0],rings[-1][0]])
    for j in range(n):
        F.extend([(len(V)-2,j,(j+1)%n),(len(V)-1,(len(rings)-1)*n+(j+1)%n,(len(rings)-1)*n+j)])
    return raw(V,F)
def profile(x,z,rows,n=12,ruff=0,seed=1):return sweep([((x,y,z+dz),rx,rz) for y,rx,rz,dz in rows],n,ruff,seed)
def ell(c,s,n=12,m=8,ruff=0,seed=1):
    rows=[]
    for k in range(m+1):
        a=-pi/2+pi*k/m;rows.append((c[1]+s[1]*sin(a),max(.0002,s[0]*cos(a)),max(.0002,s[2]*cos(a)),0))
    return profile(c[0],c[2],rows,n,ruff,seed)
def tube(a,b,r1,r2=None,n=9,ruff=0):
    if r2 is None:r2=r1
    d=np.array(b)-np.array(a)
    return sweep([(a,r1*.75,r1*.75),(np.array(a)+d*.08,r1,r1),(np.array(a)+d*.92,r2,r2),(b,r2*.75,r2*.75)],n,ruff)
def curve(points,radii,n=8,ruff=0):
    return sweep([(p,r,r*.87) for p,r in zip(points,radii)],n,ruff)
# irregular bevel bricks and armour plates; straight spans, chamfered corners.
def block(c,s,bevel=.13,rot=0,jitter=0,seed=1):
    r=random.Random(seed); w,h,d=np.array(s)*.5; k=min(w,d,h)*bevel
    corners=[(-w+k,-d),(w-k,-d),(w,-d+k),(w,d-k),(w-k,d),(-w+k,d),(-w,d-k),(-w,-d+k)]
    V=[];F=[]
    rings=[(-h,1),(h,1)] if jitter else [(-h,.86),(-h+k,1),(h-k,1),(h,.86)]
    for y,fac in rings:
        for x,z in corners:V.append((x*fac+r.uniform(-jitter,jitter),y+r.uniform(-jitter,jitter),z*fac+r.uniform(-jitter,jitter)))
    for i in range(len(rings)-1):
        for j in range(8):
            a=i*8+j;b=i*8+(j+1)%8;F.extend([(a,a+8,b),(b,a+8,b+8)])
    top=(len(rings)-1)*8
    for j in range(1,7):F.extend([(0,j,j+1),(top,top+j+1,top+j)])
    return trans(raw(V,F),c,rot=rot)
def ico_rock(c,s,seed,sub=2):
    # Sculpted angular rock: asymmetric broken strata in an irregular hull.
    r=random.Random(seed)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=1)
    o=bpy.context.object; v=[]
    for vv in o.data.vertices:
        x,y,z=vv.co; q=1+.12*sin(x*9+y*7+seed)+.09*sin(z*11-y*13)+r.uniform(-.05,.05)
        # cleaves and multiple compressed layers; asymmetry is intentional
        y=y*.92+.09*sin(x*4.8+z*2.3+seed)
        x=x*q+.14*y+.06*sin(y*13+z*6);z=z*q+.1*sin(y*10+x*5)
        v.append((x*s[0]+c[0],y*s[1]+c[1],z*s[2]+c[2]))
    f=[tuple(p.vertices) for p in o.data.polygons];bpy.data.objects.remove(o,do_unlink=True)
    return raw(v,f)
def fused(parts,voxel=.014,target=700):
    """Sculpt union, smooth and simplify via native Blender voxel remesh."""
    vs=[];fs=[]
    for v,f in parts:fs.extend((f+len(vs)).tolist());vs.extend(v.tolist())
    m=bpy.data.meshes.new('sculpt');m.from_pydata(vs,[],fs);m.update()
    o=bpy.data.objects.new('sculpt',m);bpy.context.collection.objects.link(o);bpy.context.view_layer.objects.active=o;o.select_set(True)
    try:
        # consistent outward normals before remesh
        bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
        o.data.remesh_voxel_size=voxel;bpy.ops.object.voxel_remesh()
        if len(o.data.polygons):
            sm=o.modifiers.new('Sculpt smoothing','SMOOTH');sm.factor=.65;sm.iterations=3;bpy.ops.object.modifier_apply(modifier=sm.name)
            de=o.modifiers.new('Game topology','DECIMATE');de.ratio=min(1.,target/max(1,len(o.data.polygons)*2));bpy.ops.object.modifier_apply(modifier=de.name)
            o.data.calc_loop_triangles();V=[tuple(v.co) for v in o.data.vertices];F=[tuple(t.vertices) for t in o.data.loop_triangles]
            if F:return raw(V,F)
    except Exception as e: print('sculpt fallback',str(e),flush=True)
    finally:
        if bpy.context.object and bpy.context.object.mode!='OBJECT':bpy.ops.object.mode_set(mode='OBJECT')
        bpy.data.objects.remove(o,do_unlink=True)
    return raw(vs,fs)
def ribbon(points,w,depth=.015):
    # cloth panel with irregular folds; columns are interpolated per row.
    V=[];F=[];n=7
    for i,(x,y,z,half) in enumerate(points):
        for j in range(n):
            t=j/(n-1)*2-1;V.append((x+t*half,y,z+depth*sin(t*pi*3+i*.65)*(1-abs(t)*.18)))
    for i in range(len(points)-1):
        for j in range(n-1):
            a=i*n+j;b=a+1;c=a+n;d=c+1;F.extend([(a,b,c),(b,d,c)])
    return raw(V,F)
def polyplate(points,depth=.025):
    # front silhouette, bevel by inner/outer ring. Points ordered around polygon.
    p=np.asarray(points);ctr=np.mean(p,axis=0);v=np.vstack([p,lerp(p,ctr,.08)+[0,0,depth],p-[0,0,depth*.7]])
    n=len(p);f=[]
    for i in range(n):
        j=(i+1)%n;f.extend([(i,j,j+n),(i,j+n,i+n),(i,i+2*n,j+2*n),(i,j+2*n,j)])
    for i in range(1,n-1):f.extend([(n,n+i,n+i+1),(2*n,2*n+i+1,2*n+i)])
    return raw(v,f)
def ring(c,r,th,n=16,plane='xz'):
    ps=[]
    for i in range(n+1):
        a=i*2*pi/n;ps.append((c[0]+r*cos(a),c[1]+(r*sin(a) if plane=='xy' else 0),c[2]+(r*sin(a) if plane=='xz' else 0)))
    return curve(ps,[th]*(n+1),6)
def rnorm(v,f): 
    n=np.zeros_like(v,dtype=float); a,b,c=v[f[:,0]],v[f[:,1]],v[f[:,2]];d=np.cross(b-a,c-a)
    for i in range(3):np.add.at(n,f[:,i],d)
    lens=np.linalg.norm(n,axis=1);n/=np.maximum(lens[:,None],1e-8);return n
# Model pieces: UVs confined to one atlas tile; vertex colour contains hand
# painted shading, highlights, and team mask. All pieces share ONE material.
class Part:
    def __init__(self,name,pivot=(0,0,0),parent=None,grid=4):
        self.name=name;self.pivot=pivot;self.parent=parent;self.pieces=[];self.flex=None;self.grid=grid;self.surface_finish=False
    def add(self,m,tile,tint=WHITE,team=False,flat=False,blend=False):
        self.pieces.append((m,tile,tint,team,flat,blend));return self
    def bend(self,child,axis,width):
        # Blend across a short joint collar; armour/held objects stay rigid.
        self.flex=(child.name,np.array(child.pivot),norm(np.array(axis,dtype=float)),width)
    def geom(self,joint=0,joint_index=None):
        pos=[];nor=[];uv=[];col=[];teams=[];idx=[];joints=[];weights=[];offset=0
        for (v,f),tile,tint,team,flat,blend in self.pieces:
            if flat:
                v=v[f.flatten()];f=np.arange(len(v)).reshape(-1,3)
            n=rnorm(v,f);mi=v.min(0);ma=v.max(0);extent=np.maximum(ma-mi,.001)
            # Project high-detail art over each material patch. Irradiance baked
            # conservatively from orientation and sculpt creases, no black AO.
            # For static architecture, choose the true horizontal face axis
            # (also for rotated ashlar blocks). Front-only X/Y projection
            # squeezed the atlas down to streaks on the side walls.
            u=(v[:,0]-mi[0])/extent[0];w=(v[:,1]-mi[1])/extent[1]
            if extent[1]<extent[2]*.55:w=(v[:,2]-mi[2])/extent[2]
            def unit(values):
                return (values-values.min())/max(float(np.ptp(values)),.001)
            if self.surface_finish and tile in (ROCK,STONE,WOOD,ROOF):
                xz=v[:,[0,2]]
                cov=(xz-xz.mean(0)).T@(xz-xz.mean(0))
                eig,axes=np.linalg.eigh(cov)
                if extent[1]<max(extent[0],extent[2])*.27 and eig[0]>eig[1]*.18:
                    # Horizontal coping stones & platforms.
                    u=unit(xz[:,0]);w=unit(xz[:,1])
                elif eig[1]>max(eig[0]*1.55,1e-8):
                    u=unit(xz@axes[:,1]);w=unit(v[:,1])
                if tile==ROCK:
                    # A unique subregion of one *unjointed* limestone tile;
                    # seams and bevels come from the physical masonry.
                    cx,cy,cz=v.mean(0)
                    sz=.58+.15*(.5+.5*sin(cx*41+cz*13+cy*27))
                    u=.035+(.93-sz)*(.5+.5*sin(cx*37+cy*53+cz*19))+u*sz
                    w=.035+(.93-sz)*(.5+.5*cos(cx*17+cy*31+cz*43))+(1-w)*sz
                else:
                    u=.035+.93*u;w=.035+.93*(1-w)
            elif self.grid==2 and tile in (1,2,3):
                # For foliage, map the canopy/needle fan rather than its
                # narrow Y extent, so the top-facing camera sees real leaves.
                xz=v[:,[0,2]]
                if tile in (2,3):
                    cov=(xz-xz.mean(0)).T@(xz-xz.mean(0))
                    _,axes=np.linalg.eigh(cov)
                    u=unit(xz@axes[:,0]);w=unit(xz@axes[:,1])
                else:
                    u=unit(xz[:,0]);w=unit(xz[:,1])
                u=.035+.93*u;w=.035+.93*(1-w)
            else:
                u=.035+.93*u;w=.035+.93*(1-w)
            uvv=np.column_stack(((tile%self.grid+u)/self.grid,(tile//self.grid+w)/self.grid))
            rand=.93+.07*np.sin(v[:,0]*29+v[:,1]*19+v[:,2]*31)
            shade=np.clip(.86+.14*n[:,1]+.06*n[:,2]+.07*np.sin(v[:,1]*13+v[:,0]*5),.67,1.)
            # Stone geometry already has cavities, bevels and real shadows.
            # Avoid multiplying these by a second, strongly dark baked shade.
            if self.surface_finish and tile in (STONE,ROCK,ROOF):
                shade=.91+.09*n[:,1]
                rand=.94+.06*np.sin(v[:,0]*29+v[:,1]*19+v[:,2]*31)
            color=np.clip(np.array(tint)[None,:]*shade[:,None]*rand[:,None],0,1)
            pos.extend(v);nor.extend(n);uv.extend(uvv);col.extend(color);teams.extend([int(team)]*len(v));idx.extend((f+offset).flatten());offset+=len(v)
            if joint_index is not None:
                J=np.zeros((len(v),4),dtype=np.uint8);J[:,0]=joint
                W=np.zeros_like(J);W[:,0]=255
                if blend and self.flex:
                    child,pivot,axis,width=self.flex
                    t=np.clip(.5+(v-pivot)@axis/(2*width),0,1);t=t*t*(3-2*t)
                    w=np.round(t*255).astype(np.uint8)
                    J[:,1]=joint_index[child];W[:,1]=w;W[:,0]=255-w
                joints.extend(J);weights.extend(W)
        arr=np.array(pos,dtype=np.float32)
        return (arr,np.array(nor),np.array(uv),np.array(col),np.array(teams),np.array(idx),np.array(joints),np.array(weights))

class GLB:
    def __init__(self,name,atlas='atlas.jpg'):
        self.data=bytearray();self.g={'asset':{'version':'2.0','generator':'Stack & Siege original sculpt atelier / Blender 4.x'},'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'buffers':[{}],'bufferViews':[],'accessors':[],'images':[{'uri':atlas}],'textures':[{'source':0,'sampler':0}],'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':33071,'wrapT':33071}],'materials':[{'name':'Diorama shared diffuse','pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':.86},'doubleSided':True}]}
        self.name=name
    def acc(self,arr,dtype,comp,typ,normalized=False,bounds=False,target=None,stride=None):
        a=np.asarray(arr,dtype=dtype);off=len(self.data);self.data.extend(a.tobytes());self.data.extend(b'\x00'*(-len(self.data)%4));view={'buffer':0,'byteOffset':off,'byteLength':a.nbytes}
        if target:view['target']=target
        if stride:view['byteStride']=stride
        vi=len(self.g['bufferViews']);self.g['bufferViews'].append(view)
        d={'bufferView':vi,'componentType':comp,'count':int(len(a)),'type':typ}
        if normalized:d['normalized']=True
        if bounds:d['min']=a.min(0).tolist();d['max']=a.max(0).tolist()
        i=len(self.g['accessors']);self.g['accessors'].append(d);return i
    def primitive(self,parts,rig=False):
        p=[];n=[];u=[];c=[];m=[];i=[];j=[];w=[];off=0
        joint_index={part.name:bi for bi,part in enumerate(parts)} if rig else None
        for bi,part in enumerate(parts):
            if not part.pieces:continue
            P,N,U,C,M,I,J,W=part.geom(bi,joint_index)
            p.extend(P);n.extend(N);u.extend(U);c.extend(C);m.extend(M);i.extend(I+off);j.extend(J);w.extend(W);off+=len(P)
        assert off<65536,(self.name,off)
        # Normals and UVs compactly quantized per KHR_mesh_quantization.
        self.g['extensionsUsed']=['KHR_mesh_quantization'];self.g['extensionsRequired']=['KHR_mesh_quantization']
        ats={'POSITION':self.acc(p,'<f4',5126,'VEC3',bounds=True,target=34962),'NORMAL':self.acc(np.column_stack((np.round(np.array(n)*127),np.zeros(len(n)))),'i1',5120,'VEC3',normalized=True,target=34962,stride=4),'TEXCOORD_0':self.acc(np.round(np.array(u)*65535),'<u2',5123,'VEC2',normalized=True,target=34962),'COLOR_0':self.acc(np.column_stack((np.round(np.array(c)*255),np.full(len(c),255))),'u1',5121,'VEC4',normalized=True,target=34962),'_TEAM':self.acc(np.column_stack((m,np.zeros((len(m),3)))),'u1',5121,'SCALAR',target=34962,stride=4)}
        if rig:
            ats['JOINTS_0']=self.acc(j,'u1',5121,'VEC4',target=34962)
            ats['WEIGHTS_0']=self.acc(w,'u1',5121,'VEC4',normalized=True,target=34962)
        pr={'attributes':ats,'indices':self.acc(i,'<u2',5123,'SCALAR',target=34963),'material':0,'mode':4}
        mi=len(self.g['meshes']);self.g['meshes'].append({'primitives':[pr]});return mi,len(i)//3,off
    def finish(self,extras):
        self.g['extras']=extras;self.g['buffers'][0]['byteLength']=len(self.data)
        b=json.dumps(self.g,separators=(',',':'),ensure_ascii=True).encode();b+=b' '*(-len(b)%4);d=self.data
        dst=OUT/(self.name+'.glb')
        dst.write_bytes(struct.pack('<III',0x46546C67,2,12+8+len(b)+8+len(d))+struct.pack('<II',len(b),0x4E4F534A)+b+struct.pack('<II',len(d),0x004E4942)+d)
        print(self.name,extras.get('triangles'),dst.stat().st_size,flush=True)
    def rig(self,parts,meta):
        mesh,tri,vert=self.primitive(parts,True)
        nodes=self.g['nodes']; nodes.append({'name':'model','mesh':mesh,'skin':0})
        inv=[];ids={part.name:i+1 for i,part in enumerate(parts)}
        for i,p in enumerate(parts):
            parent=ids[p.parent or 'body'] if i else None
            local=np.array(p.pivot)-np.array(parts[parent-1].pivot) if parent is not None else p.pivot
            nodes.append({'name':p.name,'translation':[float(x) for x in local]})
            if parent is not None:nodes[parent].setdefault('children',[]).append(i+1)
            mat=np.identity(4,dtype=np.float32);mat[:3,3]=-np.array(p.pivot);inv.append(mat.T.flatten())
        self.g['skins']=[{'joints':list(range(1,len(nodes))),'skeleton':1,'inverseBindMatrices':self.acc(inv,'<f4',5126,'MAT4')}]
        self.g['scenes'][0]['nodes']=[0,1];self.finish({'type':'unit','triangles':tri,'vertices':vert,**meta})
    def static(self,parts,meta={},stages=False):
        tris=verts=0
        for p in parts:
            m,t,v=self.primitive([p]);tris+=t;verts+=v;idx=len(self.g['nodes'])
            self.g['nodes'].append({'name':p.name,'mesh':m,'extras':{'pivot':list(p.pivot)}});self.g['scenes'][0]['nodes'].append(idx)
        if stages:
            self.g['scenes']=[{'name':'Level '+str(i+1),'nodes':[2*i,2*i+1]} for i in range(len(parts)//2)]
        self.finish({'type':'static','triangles':tris,'vertices':verts,**meta})

# ------------- sculpted characters -------------
def eye(p,x,y,z,size,glow=(1,.74,.15)):
    p.add(ell((x,y,z-.004),(size*1.65,size*.85,size*.65),8,5),FUR,DARK)
    p.add(ell((x,y,z+size*.23),(size*.82,size*.58,size*.52),8,5),BONE,glow)
def humanoid(kind):
    data={
      'goblin':(.78,.18,.245,SKIN,13,.61,1.04),
      'orc':(.98,.26,.31,SKIN,9,.62,1.13),
      'troll':(1.16,.35,.35,TROLL,6.6,.47,1.15),
      'knight':(.99,.23,.36,IRON,8,.50,1.14),
      'recruit':(.92,.19,.32,HUMAN,10,.63,1.02),
      'healer':(.93,.18,.30,SKIN,8,.40,1.08),
      'skeleton':(.90,.16,.30,BONE,12,.64,.97)
    }
    H,W,hip,skin,gait,swing,scale=data[kind];f=H/.98
    armoured=kind in ('orc','knight','recruit'); is_skel=kind=='skeleton'; hood=kind in ('goblin','healer')
    body=Part('body');parts=[body]
    shoulder=H*.65;neck=H*.78;heady=H*.87;headr=H*(.15 if kind=='goblin' else .115 if kind=='knight' else .13)
    # anatomical torso with integrated pectoral/shoulder form, narrower hips and hunched back
    torso=profile(0,0,[(hip-.035,W*.49,W*.37,-.012),(hip,W*.61,W*.48,-.012),(H*.41,W*.65,W*.55,0),(H*.53,W*.82,W*.67,.016),(shoulder,W*.93,W*.57,.010),(H*.73,W*.61,W*.43,-.015),(neck,W*.24,W*.27,.019)],16,.035,3)
    if is_skel:
        body.add(curve([(0,hip,0),(0,H*.48,-.02),(0,shoulder,-.012),(0,neck,0)],[.035,.035,.038,.031]),BONE)
        body.add(ell((0,hip+.015,.005),(W*.6,.066,.074),12,7),BONE,(.94,.92,.79))
        for k in range(5):
            y=H*(.43+.047*k);rad=W*(.8+sin(k*.6)*.18)
            for s in [-1,1]:
                body.add(curve([(0,y,-.033),(s*rad*.75,y+.015,-.022),(s*rad,y,.048),(s*rad*.55,y-.021,.096),(s*.028,y-.025,.099)],[.018,.018,.015,.013,.008],7),BONE)
        body.add(tube((0,H*.43,.093),(0,H*.64,.09),.021,.024),BONE)
    else:
        torsoTile=skin if kind=='troll' else LEATHER if kind in ('orc','goblin','healer') else IRON if kind=='knight' else CLOTH
        if kind in ('troll','orc'):
            pecs=[ell((s*W*.39,H*.57,W*.36),(W*.54,H*.11,W*.34),12,8,.04,4+s) for s in [-1,1]]
            if kind=='troll':
                belly=ell((0,H*.43,W*.29),(W*.67,H*.12,W*.47),12,7,.035)
                torso=fused([torso,belly,*pecs],.013,920)
        body.add(torso,torsoTile,(.88,.94,.87) if kind=='troll' else WHITE,team=kind=='recruit')
        # joint above the vest
        if not hood and not kind=='knight':body.add(tube((0,H*.68,0),(0,H*.83,.05),headr*.66,headr*.75,12),skin)
        if kind in ('orc','knight','recruit'):
            # chamfered sculpted cuirass; overlapping plates, rivets, waist harness
            c=H*.55;front=W*.53
            pts=[(-W*.74,c+H*.095,front),(0,c+H*.13,front+.04),(W*.74,c+H*.095,front),(W*.54,c-H*.11,front+.009),(0,c-H*.14,front+.035),(-W*.54,c-H*.11,front+.009)]
            body.add(polyplate(pts,.035),IRON,(.82,.91,.98))
            for s in [-1,1]:
                body.add(curve([(s*W*.66,c+H*.09,front+.02),(s*W*.36,c+.012,front+.072),(0,c-H*.08,front+.08)],[.015,.014,.013]),GOLD)
                body.add(ell((s*W*.47,c+.047,front+.053),(.018,.021,.014),7,5),GOLD)
            for k in range(3):
                y=hip+.045+k*.046;body.add(polyplate([(-W*.53,y+.022,front-.02),(W*.53,y+.022,front-.02),(W*.44,y-.023,front+.015),(-W*.44,y-.023,front+.015)],.014),IRON,(.83,.88,.94))
            # cloth coat-tail and tabard material: team colour is not on skin.
            body.add(ribbon([(0,hip+.09,front+.044,W*.23),(0,hip-.035,front+.04,W*.20),(.01,hip-.12,front+.015,W*.18)],W*.46),CLOTH,TEAM,True)
        elif hood:
            # layered late medieval textile, cowl and waistcoat
            body.add(ribbon([(0,shoulder+.035,W*.38,W*.6),(0,H*.49,W*.61,W*.49),(0,hip,W*.50,W*.6),(0,hip-.05,W*.40,W*.64)],W),LEATHER,(.86,.75,.58) if kind=='goblin' else (.72,.62,.48))
            body.add(curve([(-W*.53,shoulder,.05),(0,H*.53,W*.65),(W*.62,hip+.03,.07)],[.023,.022,.021]),LEATHER,(.87,.72,.48))
        elif kind=='troll':
            body.add(ribbon([(0,hip+.043,W*.44,W*.65),(0,hip-.02,W*.52,W*.51),(.015,hip-.11,W*.38,W*.39)],W),LEATHER)
        # Belt
        body.add(profile(0,0,[(hip+.016,W*.66,W*.50,0),(hip+.062,W*.68,W*.51,0)],14),LEATHER)
        body.add(block((0,hip+.04,W*.53),(.09,.057,.032),.2),GOLD)
    if is_skel:
        for sign in [-1,1]:
            body.add(curve([(sign*W*.62,shoulder,.028),(sign*W*.43,H*.48,.106),(sign*W*.25,hip+.025,.082)],[.024,.018,.016],7),LEATHER,(.76,.66,.48))
        body.add(ribbon([(0,hip+.045,.106,W*.46),(0,hip-.043,.104,W*.34),(.02,hip-.13,.094,W*.19)],W,depth=.009),CLOTH,TEAM,True)
        body.add(block((0,hip+.042,.121),(.075,.041,.025),.24),GOLD)
    elif kind=='goblin':
        for sign in [-1,1]:
            body.add(block((sign*W*.58,hip+.033,.055),(.074,.10,.060),.25),LEATHER,(.71,.56,.40))
            body.add(curve([(sign*W*.58,shoulder+.017,.013),(sign*W*.52,shoulder-.034,.087)],[.031,.020],7),LEATHER)
    if kind=='troll':
        # Anatomy like the rocky grey troll in the card: broad deltoids,
        # prominent belly and a mossy back ridge, not an armoured orc.
        for sign in [-1,1]:
            body.add(ico_rock((sign*W*.58,H*.686,-W*.13),(W*.32,.061,W*.30),91+sign,1),MOSS,(.88,.93,.75),flat=True)
            body.add(curve([(sign*W*.16,H*.64,-W*.51),(sign*W*.40,H*.56,-W*.62),(sign*W*.45,H*.48,-W*.54)],[.025,.032,.014],7),TROLL)
    elif kind=='healer':
        body.add(curve([(-W*.49,shoulder,.10),(0,H*.56,W*.69),(W*.49,shoulder,.10)],[.016,.016,.016],7),GOLD)
        body.add(ico_rock((0,H*.54,W*.70),(.044,.056,.025),42,1),BONE,(.25,.78,1),flat=True)
    elif kind=='orc':
        for sign in [-1,1]:
            body.add(ell((sign*W*.69,H*.53,W*.20),(W*.20,H*.075,W*.29),10,6),SKIN)
            body.add(curve([(sign*W*.6,hip+.05,W*.43),(sign*W*.51,hip-.07,W*.40)],[.036,.025],7),LEATHER)
    # Sculpted face; not a ball. Nose, brow, cheekbones and jaw fused.
    skullJoint=Part('head',(0,neck,0));parts.append(skullJoint)
    h=heady; r=headr; z=.045 if kind in ('goblin','orc') else .09 if kind=='troll' else .01
    if kind=='knight':
        head=profile(0,z,[(h-r*.90,r*.63,r*.66,0),(h-r*.48,r*.94,r*.81,.012),(h+r*.1,r*.97,r*.98,0),(h+r*.66,r*.77,r*.77,-.018),(h+r*.98,r*.30,r*.40,-.022),(h+r*1.06,.002,.002,-.018)],14)
        skullJoint.add(head,IRON,(.85,.89,.96))
        # shaped visor with black aperture, golden ridge, angular cheek plates
        skullJoint.add(polyplate([(-r*.89,h+r*.23,z+r*.66),(0,h+r*.40,z+r*.98),(r*.89,h+r*.23,z+r*.66),(r*.65,h-r*.60,z+r*.78),(0,h-r*.86,z+r*.96),(-r*.65,h-r*.60,z+r*.78)],.022),IRON)
        skullJoint.add(curve([(-r*.84,h+r*.26,z+r*.80),(0,h+r*.35,z+r*.99),(r*.84,h+r*.26,z+r*.80)],[.012,.013,.012],6),GOLD)
        skullJoint.add(polyplate([(-r*.80,h+r*.18,z+r*.92),(r*.80,h+r*.18,z+r*.92),(r*.64,h-.005,z+r*.96),(-r*.64,h-.005,z+r*.96)],.008),FUR,(.12,.12,.12))
        skullJoint.add(curve([(0,h-r*.64,z+r*1.00),(0,h+r*.2,z+r*1.09),(0,h+r*.85,z+r*.59),(0,h+r*1.12,z-.015)],[.009,.013,.013,.009]),GOLD)
        for s in [-1,1]:
            for k in range(3):skullJoint.add(block((s*(r*.23+k*r*.19),h-r*.36,z+r*.995),(.011,.026,.008),.2),FUR,DARK)
        skullJoint.add(curve([(0,h+r*.96,z-.02),(0,h+r*1.53,z-.049),(0,h+r*1.35,z-r*.75),(0,h+r*.85,z-r*1.26)],[.035,.03,.021,.002],9),CLOTH,TEAM,True)
    else:
        skull=profile(0,z,[(h-r*.92,r*.48,r*.59,.025),(h-r*.52,r*.81,r*.73,.03),(h-r*.15,r*.91,r*.80,.009),(h+r*.36,r*.93,r*.83,-.011),(h+r*.77,r*.69,r*.66,-.018),(h+r*.98,r*.19,r*.22,-.024)],16,.023)
        nose=ell((0,h-r*.07,z+r*.85),(r*.28,r*.34,r*.43),12,8)
        jaw=ell((0,h-r*.52,z+r*.26),(r*.77,r*.45,r*.69),12,8)
        cheeks=[ell((s*r*.55,h-r*.18,z+r*.52),(r*.4,r*.34,r*.38),10,7) for s in [-1,1]]
        brows=[ell((s*r*.42,h+r*.31,z+r*.66),(r*.46,r*.2,r*.33),10,6) for s in [-1,1]]
        head=fused([skull,jaw,*cheeks,*brows] if is_skel else [skull,nose,jaw,*cheeks,*brows],.009 if kind=='goblin' else .010,520)
        skullJoint.add(head,skin,(.89,.94,.84) if kind in ('goblin','orc') else WHITE)
        for s in [-1,1]:
            eye(skullJoint,s*r*.40,h+r*.15,z+r*.84,r*(.135 if kind in ('goblin','orc','troll') else .15),(.95,.74,.18) if kind not in ('recruit','healer') else (.58,.76,.86))
            if kind in ('orc','goblin','troll'):
                skullJoint.add(curve([(s*r*.68,h+r*.14,z-.008),(s*r*1.2,h+r*.32,z-.018),(s*r*1.63,h+r*.85,z-.054)],[r*.37,r*.22,.002],9),skin)
                skullJoint.add(curve([(s*r*.49,h-r*.61,z+r*.79),(s*r*.55,h-r*.32,z+r*.97),(s*r*.59,h-r*.09,z+r*.91)],[r*.17,r*.11,.001],8),BONE)
            if is_skel:
                skullJoint.add(ell((s*r*.43,h+r*.08,z+r*.79),(r*.30,r*.29,r*.17),10,6),FUR,DARK)
        skullJoint.add(curve([(-r*.52,h-r*.41,z+r*.78),(0,h-r*.46,z+r*.93),(r*.52,h-r*.41,z+r*.78)],[r*.07,r*.073,r*.07]),FUR,DARK)
        if is_skel:
            # Open battle helmet, the face and jaw remain readable.
            skullJoint.add(profile(0,z,[(h+r*.36,r*1.04,r*1.00,0),(h+r*.49,r*1.06,r*.99,0),(h+r*.87,r*.70,r*.74,-.012),(h+r*1.14,.005,.005,-.014)],12),IRON,(.75,.79,.77))
            skullJoint.add(ring((0,h+r*.38,z),r*1.035,.012,12),GOLD,(.78,.66,.46))
            for sign in [-1,1]:
                skullJoint.add(polyplate([(sign*r*.91,h+r*.43,z+.01),(sign*r*1.01,h+r*.45,z+r*.47),(sign*r*.90,h-r*.32,z+r*.15),(sign*r*.84,h-r*.10,z-.025)],.016),IRON)
            skullJoint.add(polyplate([(-r*.16,h-r*.12,z+r*.88),(r*.16,h-r*.12,z+r*.88),(0,h-r*.38,z+r*.96)],.012),FUR,DARK)
            for k in range(5):
                skullJoint.add(block(((k-2)*r*.23,h-r*.51,z+r*.85),(r*.19,r*.24,r*.18),.2),BONE)
        elif hood:
            # hood around face with dark interior, swept point and creased hem
            V=[];F=[];nr=8;nc=15
            for i in range(nr):
                t=i/(nr-1); y=h-r*.86+t*r*1.93;rx=r*(.84+.23*sin(t*pi));rz=r*(.84+.37*sin(t*pi));a0=.62+.50*sin(t*pi)
                for j in range(nc):
                    a=a0+(2*pi-2*a0)*j/(nc-1);V.append((rx*sin(a),y,z+rz*cos(a)-.013))
            for i in range(nr-1):
                for j in range(nc-1):
                    a=i*nc+j;F.extend([(a,a+1,a+nc),(a+1,a+nc+1,a+nc)])
            skullJoint.add(raw(V,F),CLOTH,TEAM,True)
            skullJoint.add(curve([(0,h+r*.70,z-.025),(0,h+r*1.1,z-r*.18),(0,h+r*.8,z-r*1.35),(0,h+r*.28,z-r*1.62)],[r*.75,r*.57,r*.30,.003],11),CLOTH,TEAM,True)
        elif kind=='orc':
            skullJoint.add(curve([(0,h+r*.85,z+.035),(0,h+r*1.30,z-.019),(0,h+r*1.02,z-r*.8),(0,h-r*.10,z-r*.92)],[r*.24,r*.28,r*.26,.016],9),FUR)
        elif kind=='recruit':
            skullJoint.add(profile(0,z,[(h+r*.12,r*1.15,r*1.06,0),(h+r*.37,r*1.13,r*.95,0),(h+r*.95,r*.63,r*.65,-.026),(h+r*1.1,.003,.003,-.026)],12),IRON)
            skullJoint.add(ring((0,h+r*.18,z),r*1.13,.018),GOLD)
    # Leg anatomy and feet, skinned around hip joint, animated by game
    feet=[]
    for s,label in [(-1,'L'),(1,'R')]:
        x=s*W*.37;joint=(x,hip+.017,-.008);leg=Part('leg'+label,joint);parts.append(leg)
        knee=(x+s*W*.07,hip*.53,.037);ank=(x+s*W*.085,.054,-.012)
        feet.append(ank)
        shin=Part('knee'+label,knee,leg.name);parts.append(shin);leg.bend(shin,np.array(ank)-np.array(joint),max(.026,hip*.15))
        if is_skel:
            leg.add(tube(joint,knee,.025,.02),BONE);shin.add(tube(knee,ank,.019,.016),BONE);shin.add(ell(knee,(.033,.032,.027),9,5),BONE)
            shin.add(ell((ank[0],.035,.046),(.034,.033,.075),9,5),BONE)
        else:
            legTile=skin if kind=='troll' else LEATHER if kind in ('orc','goblin','recruit','healer') else IRON
            rad=W*(.37 if kind=='troll' else .25)
            leg.add(sweep([(ank,rad*.58,rad*.67),((ank[0],hip*.27,-.018),rad*.83,rad*.76),(knee,rad*.73,rad*.78),((x,hip*.77,.005),rad,rad*.9),(joint,rad*.87,rad*.76)],12,.04),legTile,blend=True)
            shin.add(ell((ank[0],.038,.047),(rad*.86,.047,rad*1.44),12,6,.035),LEATHER if kind!='knight' else IRON)
            if armoured:
                shin.add(polyplate([(knee[0]-rad*.83,knee[1]+.018,.088),(knee[0]+rad*.83,knee[1]+.018,.088),(ank[0]+rad*.54,.077,.063),(ank[0]-rad*.54,.077,.063)],.018),IRON,(.83,.89,.94))
                leg.add(ell((knee[0],knee[1]+.022,.066),(rad*.86,.039,.037),10,5),IRON)
    for s,label in [(-1,'L'),(1,'R')]:
        x=s*W*.91; joint=(x,shoulder-.01,.006);arm=Part('arm'+label,joint);parts.append(arm)
        armLen=H*(.41 if kind=='troll' else .33);rad=W*(.41 if kind=='troll' else .25)
        elbow=(x+s*rad*.60,shoulder-armLen*.52,-.03);wrist=(x+s*rad*.60,shoulder-armLen,.055);hand=(wrist[0],wrist[1]-.02,wrist[2]+.011)
        fore=Part('elbow'+label,elbow,arm.name);parts.append(fore);arm.bend(fore,np.array(wrist)-np.array(joint),max(.031,armLen*.13))
        if is_skel:
            arm.add(tube(joint,elbow,.025,.021),BONE);fore.add(tube(elbow,wrist,.019,.016),BONE);fore.add(ell(elbow,(.029,.025,.025),9,5),BONE)
            fore.add(ell(hand,(.028,.037,.023),10,6),BONE)
        else:
            aTile=IRON if kind=='knight' else skin if kind in ('goblin','orc','troll') else CLOTH
            arm.add(sweep([(wrist,rad*.58,rad*.56),(lerp(wrist,elbow,.38),rad*.91,rad*.76),(elbow,rad*.72,rad*.72),(lerp(elbow,joint,.47),rad,rad*.93),(joint,rad*.92,rad*.88)],13,.04),aTile,blend=True)
            fore.add(ell(hand,(rad*.66,rad*.78,rad*.64),11,7),skin if kind!='knight' else IRON)
            # knuckle ridges and fingers are sculptural only (not more draw calls)
            for k in range(2):
                fore.add(ell((hand[0]+(k-1)*rad*.37,hand[1]-rad*.29,hand[2]+rad*.35),(rad*.19,rad*.32,rad*.31),7,5),skin if kind!='knight' else IRON)
            if armoured:
                # angular layered pauldrons, armour edge and wrist guard
                for k in range(3):
                    cy=joint[1]-.026-k*.042;rx=rad*(1.45-k*.17)
                    arm.add(ell((x+s*.013,cy,0),(rx,.065,rad*1.21),12,7,.055),IRON,(.88,.93,1.))
                arm.add(curve([(x-s*rad*.8,joint[1]+.03,.026),(x,joint[1]+.081,.067),(x+s*rad*1.2,joint[1]+.02,.04)],[.015,.014,.01]),GOLD)
                fore.add(tube((wrist[0],wrist[1]+.015,wrist[2]),(wrist[0],wrist[1]+.10,wrist[2]-.03),rad*.82,rad*.98,10),IRON)
                if kind=='orc':
                    arm.add(curve([(x+s*rad*.67,joint[1]+.045,0),(x+s*rad*.87,joint[1]+.12,-.01),(x+s*rad*1.15,joint[1]+.19,-.026)],[rad*.44,rad*.21,.001],8),BONE)
        hx,hy,hz=hand
        if s==1:
            if kind in ('orc','troll'):
                fore.add(tube((hx,hy-.22,hz),(hx,hy+.29,hz),.023 if kind=='orc' else .036,.025 if kind=='orc' else .038),WOOD)
                if kind=='orc':
                    fore.add(polyplate([(hx,hy+.10,hz),(hx+.09,hy+.11,hz),(hx+.21,hy+.03,hz),(hx+.24,hy+.31,hz),(hx+.08,hy+.25,hz),(hx,hy+.25,hz)],.03),IRON)
                    fore.add(tube((hx,hy+.10,hz+.04),(hx,hy+.27,hz+.04),.035,.033),GOLD)
                else:
                    fore.add(ico_rock((hx,hy+.23,hz),(.145,.11,.115),17,2),ROCK,flat=True)
                    fore.add(block((hx,hy+.23,hz),(.31,.045,.24),.2),IRON)
            elif kind=='healer':
                fore.add(curve([(hx,hy-.32,hz),(hx+.013,hy+.1,hz),(hx-.02,hy+.49,hz),(hx+.065,hy+.60,hz)],[.023,.024,.021,.012]),WOOD)
                fore.add(ell((hx+.06,hy+.53,hz),(.063,.075,.062),11,8),BONE,(.30,.75,1))
                fore.add(ring((hx+.06,hy+.53,hz),.082,.011,14,'xy'),GOLD)
                for sign in [-1,1]:fore.add(curve([(hx+.06+sign*.055,hy+.46,hz),(hx+.06+sign*.085,hy+.55,hz),(hx+.06+sign*.033,hy+.63,hz)],[.016,.013,.003],6),GOLD)
            elif kind=='recruit':
                fore.add(tube((hx,hy-.29,hz),(hx,hy+.54,hz),.018,.015),WOOD)
                fore.add(curve([(hx,hy+.49,hz),(hx,hy+.60,hz),(hx,hy+.72,hz)],[.034,.046,.001]),IRON)
            else:
                ln=.47 if kind=='knight' else .33 if is_skel else .23;ww=.051 if kind=='knight' else .039
                fore.add(tube((hx,hy-.075,hz),(hx,hy+.06,hz),.023,.022),LEATHER)
                fore.add(block((hx,hy-.072,hz),(ww*2.6,.030,.045),.28),GOLD)
                fore.add(polyplate([(hx-ww*.38,hy-.087,hz),(hx+ww*.38,hy-.087,hz),(hx+ww*.51,hy-ln*.78,hz),(hx,hy-ln,hz),(hx-ww*.51,hy-ln*.78,hz)],.022),IRON)
        elif kind in ('knight','recruit','skeleton'):
            w=W*.56;shy=hy+.035;sz=hz+.072
            fore.add(polyplate([(hx-w,shy+.13,sz),(hx,shy+.17,sz),(hx+w,shy+.13,sz),(hx+w*.82,shy-.065,sz),(hx,shy-.19,sz),(hx-w*.82,shy-.065,sz)],.027),IRON)
            fore.add(polyplate([(hx-w*.79,shy+.108,sz+.031),(hx,shy+.134,sz+.035),(hx+w*.79,shy+.108,sz+.031),(hx+w*.63,shy-.049,sz+.031),(hx,shy-.145,sz+.034),(hx-w*.63,shy-.049,sz+.031)],.012),CLOTH,TEAM,True)
            fore.add(ell((hx,shy,sz+.051),(.033,.039,.025),9,6),GOLD)
            for sign in [-1,1]:fore.add(curve([(hx,shy+.10,sz+.046),(hx+sign*w*.43,shy+.025,sz+.049),(hx,shy-.09,sz+.046)],[.010,.012,.008],5),GOLD)
    if hood or kind=='knight':
        cape=Part('cape',(0,shoulder,-W*.40));parts.append(cape)
        cape.add(ribbon([(0,shoulder,-W*.41,W*.63),(0,H*.51,-W*.66,W*.74),(0,H*.32,-W*.73,W*.71),(.018,hip-.11,-W*.69,W*.62)],W,depth=.026),CLOTH,TEAM,True)
    GLB(kind).rig(parts,{'gait':gait,'swing':swing,'scale':scale,'bar':H+.16,'feet':feet})

def flyer(kind):
    dragon=kind=='drake'; p=Part('body');parts=[p]
    if dragon:
        p.add(sweep([((0,.01,-.40),.056,.06),((0,.025,-.23),.125,.11),((0,.04,.02),.17,.145),((0,.08,.23),.13,.14),((0,.19,.38),.082,.085),((0,.29,.45),.085,.08)],14,.04),SCALE)
        p.add(curve([(0,.02,-.31),(0,-.076,-.10),(0,-.074,.12),(0,.055,.32),(0,.215,.44)],[.066,.105,.108,.075,.05],12),BONE,(.82,.64,.31))
        tail=Part('tail',(0,.02,-.33));parts.append(tail)
        tailtip=Part('tailtip',(.08,-.06,-.81),'tail');parts.append(tailtip);tail.bend(tailtip,(.25,0,-1),.16)
        tail.add(curve([(0,.02,-.33),(0,.015,-.56),(.08,-.06,-.81),(.20,-.01,-1.0),(.28,.11,-1.10)],[.079,.063,.045,.026,.004],11),SCALE,blend=True)
        for k in range(3):
            c=(k*.035,.066-k*.032,-.43-k*.15)
            tail.add(curve([c,(c[0]+.02,c[1]+.068,c[2]-.045)],[.037,.001],6),BONE,(.80,.59,.32),blend=True)
        tailtip.add(curve([(.20,-.01,-1),(.28,.11,-1.10),(.32,.23,-1.14)],[.035,.023,.001],8),BONE,(.83,.65,.31))
        h=fused([ell((0,.28,.45),(.12,.10,.135),13,8),ell((0,.235,.57),(.098,.053,.145),12,7),ell((0,.18,.56),(.081,.037,.13),12,6)],.012,580)
        p.add(h,SCALE)
        for s in [-1,1]:
            eye(p,s*.085,.303,.515,.024)
            p.add(curve([(s*.079,.34,.43),(s*.127,.42,.34),(s*.151,.48,.23)],[.035,.023,.002],9),BONE)
            p.add(curve([(s*.115,.045,.15),(s*.22,-.13,.21),(s*.17,-.22,.31)],[.05,.038,.026],10),SCALE)
            for k in range(3):p.add(curve([(s*(.14+k*.035),-.22,.31),(s*(.15+k*.035),-.23,.37)],[.015,.001],6),BONE)
            p.add(curve([(s*.11,.025,-.18),(s*.22,-.13,-.24),(s*.15,-.20,-.28)],[.065,.047,.03],9),SCALE)
            for k in range(2):p.add(curve([(s*(.13+k*.035),-.20,-.29),(s*(.14+k*.035),-.23,-.22)],[.017,.002],6),BONE)
            for k in range(3):p.add(curve([(s*.067,.218,.49+k*.04),(s*.071,.181,.50+k*.04)],[.013,.001],6),BONE)
        for i in range(6):
            z=-.30+i*.125;y=.13+.05*sin(i*.5);p.add(curve([(0,y,z),(0,y+.105,z-.064)],[.052,.001],7),BONE,(.78,.59,.28))
    else:
        p.add(fused([ell((0,.01,0),(.123,.14,.18),14,9),ell((0,.085,.155),(.11,.11,.08),12,8),ell((0,.04,.205),(.065,.048,.077),12,7)],.011,580),FUR,(.88,.84,.83))
        for s in [-1,1]:
            p.add(curve([(s*.063,.16,.148),(s*.109,.28,.11),(s*.135,.37,.09)],[.044,.034,.002],10),WING)
            eye(p,s*.060,.11,.216,.020,(1,.45,.12))
            p.add(curve([(s*.048,.015,.239),(s*.057,-.039,.245)],[.018,.001],7),BONE)
    for s,name in [(-1,'L'),(1,'R')]:
        pivot=(s*.10,.055,0); wing=Part('wing'+name,pivot);parts.append(wing)
        sc=1 if dragon else .77
        def wp(x,y,z):return (s*(.10+x*sc),.055+y*sc,z*sc)
        root=wp(0,0,.03);elbow=wp(.27,.115,.10);wrist=wp(.50,.07,.07)
        tip=Part('wingtip'+name,elbow,wing.name);parts.append(tip);wing.bend(tip,(s,0,0),.14*sc)
        pts=[root,elbow,wrist,wp(.81,.02,-.08),wp(.60,-.04,-.35),wp(.43,-.02,-.28),wp(.29,-.055,-.38),wp(.13,-.04,-.26),wp(.025,0,-.13)]
        # curved, scalloped membrane panels with intermediate ridges
        for k in range(2,len(pts)-1):
            a=np.array(pts[k]);b=np.array(pts[k+1]);e=np.array(elbow);v=[e,a,b,lerp(e,a,.5)+[0,-.025,0],lerp(e,b,.5)+[0,-.025,0],lerp(a,b,.5)+[0,-.027,.023]]
            wing.add(raw(v,[(0,3,4),(3,1,5),(3,5,4),(4,5,2)]),WING,(.97,.78,.62) if dragon else (.65,.64,.69),blend=True)
        wing.add(raw([root,elbow,pts[-1],pts[-2]],[(0,1,2),(1,3,2)]),WING,blend=True)
        wing.add(curve([root,elbow,wrist,pts[3]],[.05*sc,.04*sc,.021*sc,.004],9),SCALE if dragon else FUR,blend=True)
        for k in [4,5,6,7]:
            wing.add(curve([elbow,lerp(elbow,pts[k],.54)+[0,-.012,0],pts[k]],[.025*sc,.016*sc,.0025],7),SCALE if dragon else FUR,blend=True)
    GLB(kind).rig(parts,{'fly':True,'gait':8,'swing':.5,'scale':1.03 if dragon else .90,'bar':1.50})

def golem():
    p=Part('body');parts=[p]
    # angular fissured rock limbs, stacked plates and glowing runic breaststone
    for c,s,seed in [((0,.56,0),(.30,.29,.20),7),((0,.32,0),(.21,.14,.17),6),((0,.92,.035),(.14,.125,.13),4),
                     ((-.18,.66,.095),(.17,.18,.14),11),((.19,.67,.085),(.16,.18,.14),12)]:
        p.add(ico_rock(c,s,seed,2),ROCK,flat=True)
    p.add(ico_rock((0,.62,.22),(.08,.095,.046),9,1),BONE,(.18,.92,1),team=True,flat=True)
    for s in [-1,1]:
        eye(p,s*.057,.944,.146,.028,(.35,.86,1))
        p.add(ico_rock((s*.19,.73,-.125),(.115,.055,.12),123+s,1),MOSS,flat=True)
        label='L' if s<0 else 'R'
        l=Part('leg'+label,(s*.135,.33,0));parts.append(l)
        k=Part('knee'+label,(s*.15,.18,.012),l.name);parts.append(k)
        l.add(ico_rock((s*.14,.25,0),(.12,.14,.105),7+s,2),ROCK,flat=True)
        for c,sz in [((s*.16,.11,.012),(.10,.10,.12)),((s*.16,.055,.09),(.13,.065,.16))]:
            k.add(ico_rock(c,sz,7+s,2),ROCK,flat=True)
        k.add(ico_rock((s*.15,.18,.082),(.038,.045,.025),37+s,1),BONE,(.25,.70,1),flat=True)
        a=Part('arm'+label,(s*.29,.70,0));parts.append(a)
        e=Part('elbow'+label,(s*.43,.48,.025),a.name);parts.append(e)
        a.add(ico_rock((s*.31,.68,0),(.19,.17,.15),51+s,2),ROCK,flat=True)
        for c,sz in [((s*.43,.48,.025),(.125,.14,.125)),((s*.45,.265,.06),(.17,.155,.14))]:
            e.add(ico_rock(c,sz,51+s,2),ROCK,flat=True)
        e.add(ico_rock((s*.43,.46,.13),(.035,.05,.024),46+s,1),BONE,(.25,.70,1),flat=True)
        a.add(ico_rock((s*.37,.75,.03),(.13,.04,.11),8+s,1),MOSS,flat=True)
        e.add(ico_rock((s*.46,.29,-.06),(.12,.035,.075),29+s,1),MOSS,flat=True)
    GLB('golem').rig(parts,{'gait':5.5,'swing':.43,'scale':1.15,'bar':1.30,'feet':[(-.16,.055,.09),(.16,.055,.09)]})
def ghost():
    p=Part('body');parts=[p]
    p.add(profile(0,0,[(.22,.14,.12,-.06),(.29,.17,.133,-.04),(.42,.12,.099,0),(.60,.17,.10,0),(.69,.09,.08,0)],18,.12),CLOTH,(.58,.81,1))
    p.add(ell((0,.77,0),(.15,.16,.14),13,8),CLOTH,(.53,.76,1))
    p.add(ell((0,.76,.105),(.094,.10,.049),12,7),FUR,(.15,.26,.38))
    for s in [-1,1]:
        eye(p,s*.038,.79,.146,.023,(.45,.89,1))
        a=Part('arm'+('L' if s<0 else 'R'),(s*.13,.60,.015));parts.append(a)
        a.add(curve([(s*.13,.61,0),(s*.22,.44,.03),(s*.21,.33,.13)],[.067,.06,.025],11),CLOTH,(.59,.78,1))
        a.add(curve([(s*.21,.34,.13),(s*.22,.30,.23)],[.031,.006],8),BONE,(.58,.84,1))
    wisp=Part('wisp',(0,.34,-.035));parts.append(wisp)
    for i in range(5):
        a=i*pi*2/5
        wisp.add(curve([(sin(a)*.09,.42,cos(a)*.07),(sin(a)*.19,.24,cos(a)*.14-.08),(sin(a+.52)*.22,.05+.026*i,cos(a+.52)*.16-.24)],[.069,.048,.001],8),CLOTH,(.48,.78,1))
    GLB('ghost').rig(parts,{'hover':True,'gait':7,'swing':.35,'scale':.99,'bar':1.15})
def ram():
    p=Part('body');parts=[p]
    p.add(block((0,.28,0),(.44,.16,.72),.16),WOOD)
    for s in [-1,1]:
        p.add(block((s*.22,.44,0),(.07,.31,.67),.15),WOOD)
        for z in [-.29,.29]:
            p.add(tube((s*.21,.25,z),(s*.21,.66,z),.052,.045,7),WOOD)
            p.add(block((s*.21,.62,z),(.11,.10,.13),.18),IRON)
    roof=polyplate([(-.32,.61,-.37),(0,.83,-.37),(.32,.61,-.37),(.32,.61,.37),(0,.83,.37),(-.32,.61,.37)],.02)
    # Reinforced siege-frame with actual planks, iron corner braces and pennants.
    for sign in [-1,1]:
        for z in [-.24,0,.24]:
            p.add(block((sign*.256,.45,z),(.026,.26,.055),.10),WOOD,(.88,.75,.58))
        p.add(tube((sign*.267,.30,-.31),(sign*.267,.60,.29),.032,.032,6),IRON)
        p.add(tube((sign*.26,.60,-.30),(sign*.26,.30,.30),.030,.030,6),WOOD)
        p.add(ribbon([(sign*.28,.60,0,.09),(sign*.29,.44,.005,.083),(sign*.28,.35,.01,.038)],.10,depth=.009),CLOTH,TEAM,True)
    # pitched roof made of two shingled slope meshes
    for s in [-1,1]:
        p.add(raw([(0,.84,-.43),(s*.33,.61,-.43),(s*.33,.61,.43),(0,.84,.43)],[(0,1,2),(0,2,3)]),ROOF)
        for z in [-.32,-.1,.12,.34]:p.add(tube((0,.84,z),(s*.33,.61,z),.025,.021,7),WOOD)
    for s in [-1,1]:
        for i,z in enumerate([-.29,.29]):
            w=Part('wheel'+str((s+1)//2*2+i),(s*.27,.17,z));parts.append(w)
            w.add(tube((s*.28-.045,.17,z),(s*.28+.045,.17,z),.159,.159,14),WOOD)
            for k in range(4):
                an=k*pi/4;w.add(tube((s*.326,.17+.14*cos(an),z+.14*sin(an)),(s*.326,.17-.14*cos(an),z-.14*sin(an)),.016,.016,6),IRON)
    l=Part('log',(0,0,0));parts.append(l)
    l.add(tube((0,.42,-.45),(0,.42,.49),.092,.106,12),WOOD)
    l.add(ell((0,.45,.54),(.113,.14,.12),13,8),IRON,(.82,.82,.77))
    l.add(ell((0,.38,.65),(.086,.077,.095),12,6),IRON,(.67,.66,.61))
    for sign in [-1,1]:
        pts=[(sign*.092,.48,.53),(sign*.165,.52,.56),(sign*.205,.465,.585),(sign*.19,.39,.61),(sign*.145,.37,.635),(sign*.12,.415,.65)]
        l.add(curve(pts,[.045,.037,.031,.028,.021,.005],9),GOLD,(.79,.72,.56))
        l.add(ell((sign*.075,.466,.64),(.031,.024,.021),8,5),FUR,DARK)
    l.add(tube((0,.42,.24),(0,.42,.31),.118,.118,12),IRON)
    GLB('ram').rig(parts,{'gait':7,'swing':.4,'scale':1,'bar':.97})

# ------------- architecture and rock assets -------------
def cyl(p,c,rb,rt,h,tile, n=14,tint=WHITE,team=False):
    p.add(profile(c[0],c[2],[(c[1]-h/2,rb,rb,0),(c[1]-h/2+.015,rb,rb,0),(c[1]+h/2-.015,rt,rt,0),(c[1]+h/2,rt,rt,0)],n),tile,tint,team)
def facing_block(c,s,rot=0,seed=1):
    r=random.Random(seed);w,h,d=np.array(s)*.5;k=min(w,h)*.18
    xy=[(-w+k,-h),(w-k,-h),(w,-h+k),(w,h-k),(w-k,h),(-w+k,h),(-w,h-k),(-w,-h+k)]
    # front bevel to the stone's irregular broad face. No hidden rear faces.
    V=[(x,y,-d*.40) for x,y in xy]+[(x*.88+r.uniform(-.005,.005),y*.84+r.uniform(-.004,.004),d+r.uniform(-.006,.006)) for x,y in xy]
    F=[]
    for j in range(8):
        n=(j+1)%8;F.extend([(j,n,j+8),(n,n+8,j+8)])
    for j in range(1,7):F.append((8,8+j,8+j+1))
    return trans(raw(V,F),c,rot=rot)
def masonry(p,radius,h,c=(0,0,0),levels=6,N=12,taper=.13,rng=R,tintColor=WHITE):
    # individual bevelled stone blocks on the visible outer surface, mortar seams.
    x,y,z=c;H=h/levels
    cyl(p,(x,y+h/2,z),radius*.94,radius*(1-taper)*.94,h,STONE,14,tuple(.64*c for c in tintColor))
    for k in range(levels):
        rr=radius*(1-taper*(k+.5)/levels)
        for j in range(N):
            a=2*pi*(j+.5*(k%2))/N
            w=2*pi*rr/N*.97; depth=.115
            tint=.88+.16*rng.random()
            p.add(facing_block((x+sin(a)*(rr-depth*.35),y+(k+.5)*H,z+cos(a)*(rr-depth*.35)),(w,H*.96,depth),a,k*31+j),ROCK,tuple(tint*c for c in tintColor))
def battlement(p,r,y,n=10):
    cyl(p,(0,y-.045,0),r,r,.11,STONE,16)
    for j in range(n):
        a=j*2*pi/n
        p.add(block((sin(a)*r*.90,y+.10,cos(a)*r*.90),(.18,.22,.17),.25,a,jitter=.005,seed=j),STONE)
def arch(p,x,y,z,w,h,rot=0,door=True):
    # arch voussoirs follow a true rounded opening; dark backing, wood gate.
    if door:
        p.add(block((x,y+h*.32,z-.022),(w*.81,h*.68,.055),.20,rot),FUR,(.25,.25,.25))
        p.add(block((x,y+h*.29,z+.012),(w*.65,h*.57,.035),.10,rot),WOOD,(.57,.51,.43))
    rad=w*.51;base=y+h-w*.5
    for j in range(9):
        a=pi*j/8
        m=block((0,0,0),(w*.23,w*.23,.13),.19,jitter=.001)
        v,f=m; X,Y=v[:,0].copy(),v[:,1].copy();v[:,0]=X*cos(a)+Y*sin(a);v[:,1]=-X*sin(a)+Y*cos(a)
        p.add(trans(raw(v,f),(x+cos(a)*rad,base+sin(a)*rad,z)),STONE,(1,1,1))
    for s in [-1,1]:
        for k in range(3):
            p.add(block((x+s*rad,y+(k+.5)*(base-y)/3,z),(w*.23,(base-y)/3*.97,.13),.18,jitter=.001),STONE)
def tower_stage(kind,L):
    # Seven architectural families; each level adds actual construction and
    # weapon geometry. +Z is the firing direction, and the head is one mesh.
    p=Part('base'+str(L))
    stone={'frosttower':(.69,.87,1),'mage':(.89,.82,1),'flame':(.66,.62,.55),'poison':(.77,.85,.67)}.get(kind,(.89,.90,.86)); bronze=(.95,.80,.48); wood=(.88,.75,.59)
    magical=kind in ('frosttower','mage','poison','flame')
    tall=kind in ('archer','frosttower','mage')
    H=(.69 if tall else .52)+(L-1)*(.17 if tall else .13)
    r=(.33 if tall else .39)+(L-1)*.025
    side=8 if kind in ('archer','mage','ballista') else 10
    def box(part,c,s,tile,tint=WHITE,rot=0):
        part.add(block(c,s,.17,rot,jitter=.0015,seed=L),tile,tint)
    cyl(p,(0,.075,0),r+.15,r+.12,.15,STONE,side,stone)
    cyl(p,(0,.19,0),r+.105,r+.045,.10,ROCK,side,stone)
    # Arched stone keep vs open timber watchtower; low cannon platform;
    # faceted wizard/ice obelisks; alchemy and fire have heavy stone furnaces.
    if kind=='archer' and L<=2:
        for x in [-1,1]:
            for z in [-1,1]:
                a=(x*r*.72,.20,z*r*.72);b=(x*r*.82,H,z*r*.82)
                p.add(tube(a,b,.055,.047,6),WOOD,wood)
                p.add(tube((x*r*.72,.30,z*r*.72),(-x*r*.82,H-.05,z*r*.82),.026,.028,6),WOOD,wood)
        box(p,(0,.26,0),(r*1.5,.15,r*1.5),STONE,stone)
        if L==2:cyl(p,(0,.43,0),r*.78,r*.78,.29,WOOD,8,wood)
    else:
        masonry(p,r,H-.23,(0,.23,0),2+(L-1)//2,side,.12 if magical else .07,random.Random(270+L),stone)
        # Recessed slit or furnace mouth, with actual frame and buttresses.
        if kind in ('flame','poison'):
            box(p,(0,.36,r*.96),(.22,.25,.035),FUR,(.22,.19,.16))
            box(p,(0,.38,r*1.02),(.145,.075,.025),BONE,(1,.35,.035) if kind=='flame' else (.27,.8,.10))
        elif H>.75:
            box(p,(0,.48,r*.94),(.105,.25,.042),FUR,(.25,.25,.24))
            box(p,(0,.34,r*.97),(.20,.052,.09),STONE,stone)
        for j in range(2 if L<3 else 4):
            a=pi*.25+j*pi*2/(2 if L<3 else 4)
            x,z=sin(a)*r*.85,cos(a)*r*.85
            box(p,(x,(H+.23)/2,z),(.11,H-.25,.14),STONE,stone,a)
            if L>=4:box(p,(sin(a)*r,H*.37,cos(a)*r),(.17,.30,.18),ROCK,stone,a)
    # Architecture unique to the faction of magic/weaponry, visible at the
    # actual small game-camera scale. Build outward/upward rather than scaling.
    if kind=='frosttower':
        for j in range(2+(L-1)//2):
            a=pi*.2+j*2*pi/(2+(L-1)//2)
            p.add(ico_rock((sin(a)*r*.95,.30+.035*L,cos(a)*r*.95),(.10+.014*L,.19+.045*L,.13),37+L*9+j,1),BONE,(.43,.78,1),flat=True)
    elif kind=='mage':
        for j in range(3 if L<4 else 4):
            a=j*2*pi/(3 if L<4 else 4)
            p.add(curve([(sin(a)*r*.95,.24,cos(a)*r*.95),(sin(a)*(r+.04),H*.55,cos(a)*(r+.04)),(sin(a)*(r+.09),H-.11,cos(a)*(r+.09))],[.038+.004*L,.028,.018],6),GOLD,bronze)
            if L>=2: p.add(ico_rock((sin(a)*(r+.04),H*.56,cos(a)*(r+.04)),(.049,.083,.05),L*8+j,1),BONE,(.61,.30,1),flat=True)
    elif kind=='poison':
        for sign in [-1,1]:
            x=sign*(r-.04);z=r*.52
            p.add(curve([(x,.22,z),(sign*(r+.09),.31,z),(sign*(r+.09),H-.14,z),(sign*r,H-.05,z)],[.032,.043,.039,.028],7),GOLD,bronze)
            if L>=3: p.add(ell((sign*(r+.025),H*.53,z),(.078,.12+.008*L,.085),8,5),BONE,(.35,.8,.13))
    elif kind=='flame':
        for j in range(3 if L<3 else 4):
            a=j*2*pi/(3 if L<3 else 4)+pi*.23
            p.add(curve([(sin(a)*r*.91,.26,cos(a)*r*.91),(sin(a)*(r+.06),H*.66,cos(a)*(r+.06)),(sin(a)*(r+.12),H-.07,cos(a)*(r+.12))],[.039+.008*L,.032,.019],7),IRON,(.88,.75,.49))
            if L>=3: box(p,(sin(a)*(r+.04),H*.55,cos(a)*(r+.04)),(.038,.16+.024*L,.033),BONE,(1,.32,.025),a)
    elif kind=='ballista':
        for x in [-1,1]:
            for z in [-1,1]:
                p.add(tube((x*r*.65,.22,z*r*.76),(x*(r+.09),H-.05,z*r*.89),.045,.047,6),WOOD,wood)
                if L>=3:p.add(tube((x*r*.64,.22,z*r*.76),(x*(r+.09),H-.05,-z*r*.89),.025,.028,5),WOOD,wood)
    # Distinct silhouettes: an overhanging timber gallery, plated bastion,
    # crenellations, golden collars, crystalline ramparts.
    roofTile=WOOD if kind in ('archer','ballista') else STONE
    if kind=='ballista':
        box(p,(0,H,0),((r+.11)*1.8,.15,(r+.12)*1.85),WOOD,wood)
    else:cyl(p,(0,H,0),r+.13,r+.13,.14,roofTile,side,stone if roofTile==STONE else wood)
    cyl(p,(0,H-.09,0),r+.04,r+.11,.065,GOLD if magical else IRON,side,bronze if magical else (.64,.65,.63))
    if kind in ('archer','cannon','ballista'):
        for j in range(4 if L<4 else 6):
            a=(j+.5)*2*pi/(4 if L<4 else 6)
            # Corners leave the muzzle and bow clear.
            box(p,(sin(a)*(r+.07),H+.09,cos(a)*(r+.07)),(.13,.16 if L<4 else .23,.12),roofTile,stone if roofTile==STONE else wood,a)
    else:
        for j in range(3 if L<3 else 4):
            a=j*2*pi/(3 if L<3 else 4)
            if kind=='frosttower':
                p.add(ico_rock((sin(a)*r,H-.05,cos(a)*r),(.085,.18+.035*L,.095),L*31+j,1),BONE,(.37,.78,1),flat=True)
            else:
                box(p,(sin(a)*(r+.02),H+.04,cos(a)*(r+.02)),(.12,.19,.17),GOLD,bronze,a)
    if L>=2:
        p.add(ribbon([(0,H-.04,r+.11,.09),(0,H-.21,r+.105,.086),(0,H-.29,r+.10,.035)],.1,depth=.009),CLOTH,TEAM,True)
    y=H+.10;head=Part('head'+str(L),(0,y,0))
    if kind in ('archer','ballista'):
        # Archer: agile, compact bow mount. Ballista: heavy horizontal stock,
        # large symmetric bow and paired rails at elite construction stages.
        siege=kind=='ballista'; span=(.34 if siege else .24)+L*.036
        z=.12 if siege else .07; bowY=y+(.20 if siege else .31)+L*.012
        box(head,(0,y+.045,0),(.37 if siege else .27,.105,.36),WOOD,wood)
        for s in [-1,1]:
            head.add(tube((s*.13,y+.07,-.12),(0,bowY-.035,z),.039,.028,7),IRON)
            if siege or L>=3:box(head,(s*.14,y+.14,-.07),(.09,.22,.28),WOOD,wood)
        head.add(curve([(-span,bowY,z-.13),(-span*.65,bowY,z+.02),(0,bowY,z+.11),(span*.65,bowY,z+.02),(span,bowY,z-.13)],[.016,.046,.048,.046,.016],7),WOOD,wood)
        head.add(tube((-span,bowY,z-.13),(span,bowY,z-.13),.006,.006,5),BONE)
        rails=[0] if L<4 else [-.045,.045]
        for x in rails:
            head.add(tube((x,bowY,-.25),(x,bowY,.37+L*.024),.033,.033,7),WOOD,wood)
            head.add(curve([(x,bowY+.036,-.23),(x,bowY+.036,.38+L*.024),(x,bowY+.036,.45+L*.024)],[.009,.013,.001],6),IRON)
        if L>=3:
            box(head,(0,bowY-.09,-.19),(.28,.11,.14),IRON)
            for s in [-1,1]:head.add(tube((s*.16,bowY-.08,-.2),(s*.16,bowY-.08,-.08),.055,.055,10),GOLD,bronze)
        if not siege and L>=2:
            # Roofed rear lookout keeps the bow's forward arc unobstructed.
            half=.22+.025*L; rear=-.31; front=-.08
            eave=bowY+.12; ridge=eave+.19+.025*L
            for x in [-half*.8,half*.8]:
                for z in [rear,front]:
                    head.add(tube((x,y+.07,z),(x,eave,z),.029,.026,6),WOOD,wood)
            vertices=[(-half,eave,rear-.05),(0,ridge,rear-.05),(half,eave,rear-.05),(-half,eave,front+.05),(0,ridge,front+.05),(half,eave,front+.05)]
            head.add(raw(vertices,[(0,1,3),(1,4,3),(1,2,4),(2,5,4),(0,3,2),(2,3,5),(0,2,1),(3,4,5)]),ROOF,TEAM,True)
            head.add(tube((0,ridge,rear-.065),(0,ridge,front+.065),.025,.025,7),GOLD,bronze)
            if L>=4:
                for x in [-half,half]:head.add(tube((x,eave,rear-.06),(x,eave,front+.06),.022,.022,6),WOOD,wood)
        if L==5:
            head.add(curve([(-span*.87,bowY-.09,z-.15),(0,bowY-.09,z+.12),(span*.87,bowY-.09,z-.15)],[.014,.042,.014],6),GOLD,bronze)
    elif kind=='cannon':
        box(head,(0,y+.06,0),(.48,.12,.48),WOOD,wood)
        barrels=[0] if L<=2 else [-.15,.15] if L<=4 else [-.21,0,.21]
        rad=.108 if L<=2 else .081 if L<=4 else .072
        for j,x in enumerate(barrels):
            lift=.07 if L==5 and j==1 else 0
            a=np.array([x,y+.22+lift,-.21]); b=np.array([x,y+.31+lift,.36+.025*L])
            box(head,(x,y+.10+lift,-.015),(.13,.16+lift,.28),WOOD,wood)
            head.add(tube(a,b,rad,rad*1.10,12),IRON,(.82,.83,.80))
            d=norm(b-a)
            for k in ([.14,.91] if L==1 else [.1,.45,.90]):
                c=lerp(a,b,k);head.add(tube(c-d*.02,c+d*.02,rad*1.2,rad*1.2,10),GOLD,bronze)
            head.add(tube(b-d*.008,b+d*.022,rad*.81,rad*.81,12),FUR,(.10,.10,.10))
        if L>=2:
            for s in [-1,1]:head.add(tube((s*.25,y+.16,-.02),(s*.29,y+.16,-.02),.085,.085,10),GOLD,bronze)
    else:
        cyl(head,(0,y+.03,0),.24+.022*L,.28+.023*L,.10,GOLD,10,bronze)
        if kind=='frosttower':
            head.add(ico_rock((0,y+.35+.035*L,0),(.12+.024*L,.24+.039*L,.13+.018*L),31+L,1),BONE,(.28,.73,1),flat=True)
            for j in range(L+1):
                a=j*2*pi/(L+1)
                head.add(ico_rock((sin(a)*(.17+.023*L),y+.20+.018*L,cos(a)*(.17+.023*L)),(.075+.008*L,.13+.027*L,.082),91+L*9+j,1),BONE,(.47,.85,1),flat=True)
        elif kind=='mage':
            center=y+.34+.032*L
            head.add(ico_rock((0,center,0),(.13+.017*L,.14+.017*L,.13+.017*L),75,2),BONE,(.65,.32,1))
            for j in range(3 if L<3 else 4):
                a=j*2*pi/(3 if L<3 else 4)
                head.add(curve([(sin(a)*.12,y+.05,cos(a)*.12),(sin(a)*(.25+.015*L),center,cos(a)*(.25+.015*L)),(sin(a)*.14,center+.20,cos(a)*.14)],[.032,.028,.012],7),GOLD,bronze)
            head.add(ring((0,center-.12,0),.26+.015*L,.019,14),GOLD,bronze)
            if L>=3:head.add(ring((0,center+.10,0),.24+.016*L,.017,14),GOLD,bronze)
            if L==5:head.add(ico_rock((0,center+.24,0),(.075,.11,.075),87,1),BONE,(.65,.32,1),flat=True)
        elif kind=='poison':
            cap=.18+.021*L
            head.add(profile(0,0,[(y+.06,.18,.18,0),(y+.15,cap,cap,0),(y+.32,cap,cap,0),(y+.39,.14,.14,0)],12),IRON)
            head.add(ell((0,y+.39,0),(cap*.80,.12,cap*.80),12,5),BONE,(.31,.86,.10))
            for j in range(2 if L<3 else 4):
                a=j*2*pi/(2 if L<3 else 4);x,z=sin(a),cos(a)
                head.add(curve([(x*cap,y+.20,z*cap),(x*(cap+.09),y+.34,z*(cap+.09)),(x*(cap+.06),y+.51,z*(cap+.06))],[.036,.032,.024],7),GOLD,bronze)
                if L>=3:head.add(ell((x*.28,y+.16,z*.28),(.078,.12+.013*L,.078),9,5),BONE,(.25,.72,.10))
            if L==5:cyl(head,(0,y+.52,0),.085,.10,.18,GOLD,10,bronze)
        else:
            for j in range(4 if L<3 else 6):
                a=j*2*pi/(4 if L<3 else 6)
                head.add(curve([(sin(a)*.14,y+.06,cos(a)*.14),(sin(a)*(.26+.012*L),y+.20,cos(a)*(.26+.012*L)),(sin(a)*.23,y+.31+.02*L,cos(a)*.23)],[.045,.035,.014],7),GOLD,bronze)
            for j in range(3+L):
                a=j*2.399
                head.add(curve([(sin(a)*.14,y+.11,cos(a)*.14),(sin(a)*.08,y+.31+.021*L,cos(a)*.08),(sin(a+.8)*.055,y+.43+.047*L+.045*sin(j*3),cos(a+.8)*.055)],[.075,.058,.001],8),BONE,(1,.43+.025*(j%3),.035))
    return p,head

def tower(kind):
    parts=[part for L in range(1,6) for part in tower_stage(kind,L)]
    GLB('tower-'+kind).static(parts,{'kind':kind,'levels':5},stages=True)
# Castle-only lightweight ashlar: broad beveled face with no hidden back.
# The continuous wall core seals all mortar joints. Ten triangles per exposed stone.
def ashlar(c,s,rot=0,seed=1):
    r=random.Random(seed);w,h,d=np.array(s)*.5
    xy=[(-w,-h),(w,-h),(w,h),(-w,h)]
    V=[(x,y,-d*.5) for x,y in xy]+[(x*.92+r.uniform(-.006,.006),y*.85+r.uniform(-.004,.004),d+r.uniform(-.007,.007)) for x,y in xy]
    F=[(4,5,6),(4,6,7)]
    for j in range(4):
        k=(j+1)%4;F.extend([(j,k,j+4),(k,k+4,j+4)])
    return trans(raw(V,F),c,rot=rot)
def joinPart(dst,src,angle=0,offset=(0,0,0)):
    for shape,tile,tint,team,flat,blend in src.pieces:
        dst.add(trans(shape,offset,rot=angle),tile,tint,team,flat,blend)
def castle_block(c,s,bevel=.13,rot=0,seed=1):
    return block(c,s,bevel,rot,jitter=.001,seed=seed)
def castle_banner(p,x,y,z,w=.30,h=.54):
    # Cloth hangs as a pointed pennant with sculpted folds, gold edging and
    # a raised, original diamond-and-chevron clasp in the same mesh.
    p.add(castle_block((x,y+.018,z), (w+.06,.035,.048),.15),GOLD,(.88,.75,.49))
    p.add(ribbon([(x,y,z,w*.5),(x,y-h*.39,z+.015,w*.5),(x,y-h*.82,z+.008,w*.48),(x,y-h,z,.018)],w*.5,.014),CLOTH,(1,1,1),True)
    for side in [-1,1]:
        p.add(curve([(x+side*w*.49,y-.025,z+.018),(x+side*w*.49,y-h*.78,z+.022),(x,y-h,z+.018)],[.011,.010,.008],5),GOLD,(.88,.76,.53))
    emblem=[(x,y-h*.29,z+.035),(x+w*.19,y-h*.44,z+.035),(x,y-h*.62,z+.035),(x-w*.19,y-h*.44,z+.035)]
    p.add(polyplate(emblem,.008),GOLD,(1,.91,.65))
def gate_portal(p,z=.76,w=.64,h=.89,base=.07):
    # True semicircular upper gate instead of a rectangle under loose blocks.
    rad=w*.46;spring=base+h-rad;pts=[(-rad,base,z),(rad,base,z),(rad,spring,z)]
    pts.extend((rad*cos(j*pi/10),spring+rad*sin(j*pi/10),z) for j in range(1,11))
    p.add(polyplate(pts,.027),WOOD,(.55,.47,.35),flat=False)
    for j in range(7):
        x=(j-3)*rad*.26;top=spring+sqrt(max(0,rad*rad-x*x))-.045
        p.add(castle_block((x,(base+top)/2,z+.034),(.018,top-base,.018),.02),IRON,(.51,.49,.42))
    for yy in [base+.18,spring-.07]:
        p.add(castle_block((0,yy,z+.043),(rad*1.83,.038,.027),.05),IRON,(.65,.62,.48))
    # Radial tapered voussoirs follow the arch; shared plane and depth.
    for j in range(9):
        a=j*pi/9;b=(j+1)*pi/9;ri=rad+.012;ro=rad+.124
        q=[(ri*cos(a+.014),spring+ri*sin(a+.014),z+.08),(ro*cos(a+.014),spring+ro*sin(a+.014),z+.08),(ro*cos(b-.014),spring+ro*sin(b-.014),z+.08),(ri*cos(b-.014),spring+ri*sin(b-.014),z+.08)]
        p.add(polyplate(q,.052),ROCK,(.94+.07*sin(j*2.7),.91,.85))
    for side in [-1,1]:
        for j in range(4):
            p.add(ashlar((side*(rad+.065),base+(j+.5)*(spring-base)/4,z+.055),(.138,(spring-base)/4*.95,.115),seed=j+36),ROCK,(.95,.91,.86))
        p.add(castle_block((side*(rad+.083),base+.035,z+.06),(.19,.10,.19),.16),ROCK,(.89,.85,.77))
def castle_facing(p,length,z,gate=False):
    for k in range(5):
        y=.12+k*.178
        n=10 if length>1.8 else 7
        for j in range(n):
            x=(j-(n-1)/2+(k%2)*.37)*length/n
            if abs(x)+length/n*.5>length*.51 or (gate and abs(x)<.41 and y<.89):continue
            tint=.88+.16*(.5+.5*sin(k*7.2+j*3.1))
            p.add(ashlar((x,y,z),(length/n*.99,.175,.09),seed=k*31+j),ROCK,(tint,tint*.98,tint*.94))
    p.add(castle_block((0,.075,z), (length+.10,.12,.17),.10),ROCK,(.82,.80,.76))
    p.add(castle_block((0,1.00,z), (length+.11,.12,.21),.12),ROCK,(.91,.89,.83))
    for x in np.linspace(-length*.43,length*.43,6 if length>1.8 else 4):
        p.add(castle_block((x,1.15,z),(.20,.24,.25),.12),ROCK,(.92,.89,.83))
        p.add(castle_block((x,1.279,z),(.226,.055,.276),.14),ROCK,(1,.96,.89))
    if gate:
        gate_portal(p,z+.066)
        for side in [-1,1]:
            castle_banner(p,side*.77,.92,z+.17,.30,.57)
            # lantern enclosure and warm glass/torch, all baked into wall mesh.
            x=side*.51;p.add(castle_block((x,.57,z+.14),(.07,.15,.08),.09),IRON)
            p.add(ell((x,.65,z+.19),(.036,.077,.034),6,4),BONE,(1,.49,.12))
            p.add(castle_block((x,.72,z+.19),(.10,.033,.10),.12),GOLD,(.86,.68,.39))
def slit(p,y,z,w=.082,h=.25):
    p.add(ashlar((0,y,z), (w+.055,h+.05,.04),seed=12),ROCK,(.85,.85,.78))
    p.add(castle_block((0,y,z+.035),(w,h,.026),.05),IRON,(.15,.17,.18))
    p.add(castle_block((0,y-h*.48,z+.055),(w+.11,.056,.09),.12),ROCK,(.94,.91,.85))
def castle():
    wall=Part('wall');p=Part('tower');roof=Part('roof');keep=Part('keep');kr=Part('keepRoof');st=Part('stump')
    # Four closed curtain walls, real raised parapets and an arched gate.
    for z in [-.69,.69]:
        for side in [-1,1]:wall.add(castle_block((side*.67,.45,z),(.78,.90,.20),.09),STONE,(.83,.82,.77))
        wall.add(castle_block((0,.95,z),(.80,.19,.20),.09),STONE,(.80,.79,.74))
    for x in [-1.10,1.10]:wall.add(castle_block((x,.48,0),(.17,.96,1.36),.10),STONE,(.83,.81,.76))
    facade=Part('gate');castle_facing(facade,2.18,.74,True)
    for angle in [0,pi]:joinPart(wall,facade,angle)
    sides=Part('curtain');castle_facing(sides,1.42,1.10,False)
    for angle in [pi/2,-pi/2]:joinPart(wall,sides,angle)
    wall.add(castle_block((0,.96,0),(2.12,.09,1.39),.07),STONE,(.86,.84,.80))
    # Octagonal stone turrets with flared base and supported upper gallery.
    cyl(p,(0,.68,0),.43,.365,1.36,STONE,12,(.82,.81,.77))
    for k in range(8):
        y=.095+k*.155;rr=.435-.064*(k+.5)/8
        for j in range(10):
            a=2*pi*(j+.5*(k%2))/10;v=.83+.17*(.5+.5*sin(k*6.7+j*2.6))
            p.add(ashlar((sin(a)*(rr-.025),y,cos(a)*(rr-.025)),(2*pi*rr/10*.99,.155,.074),a,k*21+j),ROCK,(v,v*.98,v*.95))
    for y,rb,rt,h in [(.09,.49,.46,.18),(.27,.44,.41,.09),(1.22,.39,.45,.13),(1.39,.45,.49,.15),(1.49,.50,.50,.10)]:
        cyl(p,(0,y,0),rb,rt,h,ROCK,12,(.94,.92,.86))
    for j in range(8):
        a=j*pi/4
        p.add(castle_block((sin(a)*.407,1.285,cos(a)*.407),(.13,.21,.17),.12,a),ROCK,(.82,.79,.74))
    for j in range(4):
        w=Part('slit');slit(w,.96,.405,.075,.29);joinPart(p,w,j*pi/2)
    for angle in [0,pi]:
        flag=Part('towerShield');castle_banner(flag,0,.76,.427,.25,.44);joinPart(p,flag,angle)
    # Open fighting platforms, prominent merlons and a small team pennant
    # replace the heavy conical roofs. The entire top still falls as one part.
    cyl(roof,(0,1.55,0),.49,.49,.09,ROCK,12,(.92,.90,.86))
    for j in range(8):
        a=j*pi/4;x,z=sin(a)*.425,cos(a)*.425
        roof.add(castle_block((x,1.69,z),(.19,.23,.17),.14,a),ROCK,(.94,.91,.84))
        roof.add(castle_block((x,1.815,z),(.213,.055,.193),.10,a),ROCK,(1,.97,.90))
    roof.add(tube((0,1.57,0),(0,2.42,0),.020,.012,6),WOOD,(.78,.65,.44))
    roof.add(ell((0,2.43,0),(.038,.044,.038),6,4),GOLD)
    # Wavy forked silhouette, local mast on x=0, same geometry per turret.
    verts=[];faces=[]
    for i in range(5):
        x=i*.101
        for q in range(3):
            y=2.35-q*.101+(i*.010 if q==2 else 0)
            if i==4 and q==1:x0=x-.075
            else:x0=x
            verts.append((x0,y,.034*sin(i*1.9+q*.5)*(i/4)))
        if i<4:
            for q in range(2):
                k=i*3+q;faces.extend([(k,k+3,k+1),(k+1,k+3,k+4)])
    roof.add(raw(verts,faces),CLOTH,(1,1,1),True)
    for j in range(7):
        a=j*2*pi/7;st.add(ico_rock((sin(a)*.34,1.53+.035*(j%3),cos(a)*.34),(.13,.14,.12),j,1),ROCK,flat=True)
    # Tall square keep with solid quoins, narrow gothic openings, heraldry
    # and a compact hip roof. Its footprint and maximum height remain fixed.
    keep.add(castle_block((0,1.05,0),(.92,2.10,.92),.09),STONE,(.84,.82,.79))
    for k in range(8):
        y=.13+k*.244
        for j in range(4):
            xx=(j-1.5+(k%2)*.20)*.231
            for angle in [0,pi/2,pi,-pi/2]:
                keep.add(ashlar((xx,y,.46),(.235,.238,.080),seed=k*29+j+int(angle*10)),ROCK,(.89+.10*sin(k*2.3+j),.88,.83))
                # rotate the freshly added face around keep centre
                m,tile,tint,team,flat,blend=keep.pieces[-1];keep.pieces[-1]=(trans(m,rot=angle),tile,tint,team,flat,blend)
    for x in [-.46,.46]:
        for z in [-.46,.46]:
            for k in range(6):
                keep.add(castle_block((x,.15+k*.334,z),(.16,.33,.16),.15),ROCK,(.97,.94,.87))
    for k in [.16,1.66,2.06]:
        keep.add(castle_block((0,k,0),(1.05,.10,1.05),.13),ROCK,(.94,.91,.85))
    for an in [0,pi/2,pi,-pi/2]:
        panel=Part('keepPanel');slit(panel,1.81,.507,.12,.25)
        slit(panel,1.19,.507,.12,.43)
        if an in [0,pi]:castle_banner(panel,0,1.47,.59,.35,.72)
        joinPart(keep,panel,an)
    # Continuous four-sided hip with real eaves, overlapping shingle strips
    # and a finial; the shared roof atlas provides the small slate relief.
    for j in range(8):
        y=2.10+j*.112;r=.73*(1-j/8)
        m=profile(0,0,[(y,r+.018,r+.018,0),(y+.035,r,r,0),(y+.145,max(.024,r-.090),max(.024,r-.090),0)],4)
        kr.add(trans(m,rot=pi/4),ROOF,(.90,.92,.97),True)
    kr.add(tube((0,2.98,0),(0,3.15,0),.031,.006,8),GOLD,(1,.86,.54))
    for part in (wall,p,roof,st,keep,kr):part.surface_finish=True
    GLB('castle').static([wall,p,roof,st,keep,kr],{'kind':'castle','style':'fortified-ward'})
def fractured_stone(c,s,seed,n=9,levels=4):
    # Closed, chipped slate/granite mass. Broad angular faces, displaced
    # vertical clefts, a tilted irregular upper shelf; not an ico sphere.
    r=random.Random(seed)
    ang=[2*pi*j/n+r.uniform(-.10,.10) for j in range(n)]
    radii=[r.uniform(.82,1.12) for _ in ang]
    heights=[r.uniform(-.16,.16) for _ in ang]
    V=[];F=[]
    for k in range(levels):
        t=k/(levels-1)
        radius=[.69,1.,.86,.55][k] if levels==4 else [.72,1.,.56][k]
        y=-.92+1.84*t
        slide=.17*(t-.4)*sin(seed*.7)
        for j,a in enumerate(ang):
            q=radius*radii[j]*(1+.08*sin(j*3.1+k*.8+seed))
            # The upper ring is asymmetric and partly sheared as if
            # fractured by a slanted bedding plane.
            yy=y+heights[j]*(.6+.5*t)+.06*sin(j*1.6+k*2.7)
            V.append((q*cos(a)+slide,yy,q*sin(a)+.11*t*cos(seed)))
    for k in range(levels-1):
        for j in range(n):
            a=k*n+j;b=k*n+(j+1)%n;d=a+n;e=b+n
            F.extend([(a,d,b),(b,d,e)])
    V.extend([(0,-.94,0),(.07,.88,-.07)])
    for j in range(n):
        F.extend([(len(V)-2,j,(j+1)%n),(len(V)-1,(levels-1)*n+(j+1)%n,(levels-1)*n+j)])
    return trans(raw(V,F),c,scale=s)
def rocks():
    pp=[]
    for i in range(3):
        p=Part('rock'+str(i));pp.append(p)
        p.add(fractured_stone((0,0,0),(.91,.97,.86),15+i*19),ROCK,(.94,.97,.98),flat=True)
        for k in range(2):
            a=(k+.3)*2.65+i*.83
            p.add(fractured_stone((sin(a)*.58,-.34+k*.15,cos(a)*.54),(.47,.52+k*.13,.43),33+k+7*i,5,3),
                  ROCK,(.89+.05*k,.92,.93),flat=True)
    GLB('rocks').static(pp,{'kind':'rocks','style':'fractured-outcrops'})

# Trees use a tiny separate 2x2 material atlas: bark, oak leaves, spruce
# needles and snow-laden spruce. Existing creature/stone atlas stays unchanged.
BARK,LEAVES,NEEDLES,SNOW_NEEDLES=range(4)
def leaf_lobe(c,s,seed):
    r=random.Random(seed);x,y,z=c;rx,ry,rz=s
    # Deform smooth crown lobes as organic leaves, never as stratified rock.
    return sweep([((x-.05*rx,y-ry*.68,z),rx*.45,rz*.45),
                  ((x,y-ry*.08,z),rx,rz),
                  ((x+.09*rx,y+ry*.81,z-.10*rz),rx*.60,rz*.57)],7,.15,seed)
def spruce_spray(y,rad,a,width,seed):
    # A tapered, three-dimensional branch spray, with thick raised needle
    # ridge, drooping tip and asymmetric sides. Overlapping radial sprays
    # make a porous natural silhouette rather than a stack of cones.
    r=random.Random(seed);v=[]
    sections=[(.06,.22,.03),(.35,.91,.10),(.72,.60,.015),(1.0,.03,-.15)]
    for t,w,dy in sections:
        for side in [-1,0,1]:
            xx=side*width*w*(.90+r.random()*.20)
            yy=y+dy*rad+(1-abs(side))*.14*rad
            zz=t*rad
            v.append((xx,yy,zz))
    f=[]
    for j in range(3):
        for i in range(2):
            k=j*3+i;f.extend([(k,k+1,k+3),(k+1,k+4,k+3)])
    # Folded solid lower edge and ridge with just six additional faces.
    for j in range(3):
        k=j*3;f.extend([(k,k+3,k+2),(k+2,k+3,k+5)])
    return trans(raw(v,f),rot=a)
def vegetation():
    pp=[]
    for name in ('oak','pine','snowPine'):
        p=Part(name,grid=2);pp.append(p)
        r=random.Random(310 if name=='oak' else 421)
        if name=='oak':
            p.add(curve([(0,0,0),(.06,.38,.03),(-.035,.85,0),(.10,1.30,-.04)],[.106,.084,.052,.018],8,.05),BARK,(.92,.90,.85))
            # Main forks and an asymmetrical crown with smaller satellite
            # clumps: many lobes, visible branching and individual leaf mass.
            for j in range(8):
                a=j*2.399;d=.27+r.random()*.24;x,z=sin(a)*d,cos(a)*d;y=1.07+r.random()*.34
                p.add(curve([(0,.48+j*.073,0),(x*.58,y-.22,z*.58),(x,y,z)],[.047,.031,.009],5,.035),BARK,(.90,.88,.81))
                for k in range(4):
                    an=a+k*2.399;off=.13+r.random()*.13;xx=x+sin(an)*off;zz=z+cos(an)*off;yy=y+.09+r.random()*.21
                    q=.18+r.random()*.10
                    tint=(.80+r.random()*.20,.87+r.random()*.12,.66+r.random()*.25)
                    p.add(leaf_lobe((xx,yy,zz),(q,.14+r.random()*.11,q*.89),j*27+k+4),LEAVES,tint)
            for x,y,z in [(0,1.67,.02),(.18,1.58,-.18),(-.17,1.57,.14)]:
                p.add(leaf_lobe((x,y,z),(.23,.20,.25),101+int((x+1)*10)),LEAVES,(.93,1,.86))
        else:
            p.add(curve([(0,0,0),(.017,.59,.016),(-.014,1.36,0),(0,2.13,0)],[.073,.055,.027,.008],8,.045),BARK,(.82,.79,.73))
            for j in range(7):
                y=.33+j*.254;rad=.64*(1-j*.136)
                n=6 if j<4 else 5
                for k in range(n):
                    a=k*2*pi/n+j*.39+r.uniform(-.15,.15)
                    rr=rad*(.87+r.random()*.21)
                    t=.79+r.random()*.20
                    tile=SNOW_NEEDLES if name=='snowPine' and (j>2 or k%4!=0) else NEEDLES
                    p.add(spruce_spray(y+r.uniform(-.037,.033),rr,a,rr*.47,j*19+k),tile,(t,min(1,t+.08),min(1,t+.05)) if tile==NEEDLES else (.94,.98,1))
                    if j<3 and k%3==0:
                        p.add(spruce_spray(y+.105,rr*.63,a+.29,rr*.31,j*43+k),tile,(.82,.91,.86) if tile==NEEDLES else (.95,.99,1))
            p.add(leaf_lobe((0,2.04,0),(.105,.18,.105),77),SNOW_NEEDLES if name=='snowPine' else NEEDLES,(.95,1,.96))
        for j in range(4):
            a=j*pi/2+.24
            p.add(tube((sin(a)*.23,.018,cos(a)*.23),(0,.19,0),.026,.061,6),BARK,(.86,.80,.72))
    GLB('vegetation','vegetation.jpg').static(pp,{'kind':'vegetation','style':'branch-sprays'})

if __name__=='__main__':
    import sys
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    if '--towers-only' in sys.argv:
        for k in ['archer','cannon','frosttower','mage','poison','flame','ballista']:tower(k)
        sys.exit(0)
    if '--rocks-only' in sys.argv:
        rocks();sys.exit(0)
    if '--vegetation-only' in sys.argv:
        vegetation();sys.exit(0)
    if '--castle-only' in sys.argv:
        castle();sys.exit(0)
    if '--nature-castle' in sys.argv:
        castle();vegetation();sys.exit(0)
    if '--architecture-only' not in sys.argv:
        for k in ['goblin','orc','troll','knight','recruit','healer','skeleton']:humanoid(k)
        for k in ['bat','drake']:flyer(k)
        golem();ghost();ram()
        if '--units-only' in sys.argv:sys.exit(0)
    for k in ['archer','cannon','frosttower','mage','poison','flame','ballista']:tower(k)
    castle();rocks();vegetation()
