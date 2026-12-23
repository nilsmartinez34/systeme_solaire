// ============================================================================
// RENDU : moteur WebGL partagé, textures, matériaux des astres, halo lumineux
// ============================================================================
const Rendu = (() => {
    const manager = new THREE.LoadingManager();
    const loader = new THREE.TextureLoader(manager);
    const cache = {};
    const horloge = { value: 0 };           // temps réel partagé par tous les shaders
    let renderer, cible, post, largeur = 1, hauteur = 1, ratio = 1;

    // Les couleurs hexadécimales sont en sRGB, l'éclairage se calcule en linéaire
    const coul = (hex, k) => new THREE.Color(hex).convertSRGBToLinear().multiplyScalar(k === undefined ? 1 : k);

    function tex(path, srgb) {
        const cle = path + (srgb === false ? '|lin' : '');
        if (cache[cle]) return cache[cle];
        const integrees = window.TEXTURES_INTEGREES || {};
        const t = loader.load(integrees[path] || path);
        if (srgb !== false) t.encoding = THREE.sRGBEncoding;
        t.anisotropy = 4;
        return (cache[cle] = t);
    }

    // ------------------------------------------------------------------ Shaders
    const BRUIT = `
        vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
        vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
        vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
        float bruit(vec3 v){
            const vec2 C=vec2(1./6.,1./3.); const vec4 D=vec4(0.,.5,1.,2.);
            vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
            vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.-g;
            vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
            vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
            i=mod289(i);
            vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
            vec3 ns=.142857142857*D.wyz-D.xzx;
            vec4 j=p-49.*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.*x_);
            vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.-abs(x)-abs(y);
            vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
            vec4 s0=floor(b0)*2.+1.; vec4 s1=floor(b1)*2.+1.; vec4 sh=-step(h,vec4(0.));
            vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
            vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
            vec4 norm=1.79284291400159-.85373472095314*vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3));
            p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
            vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.); m=m*m;
            return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
        }`;

    const SOMMETS_MONDE = `
        varying vec3 vN; varying vec3 vP; varying vec3 vO; varying vec2 vUv;
        void main(){
            vUv=uv; vO=normal;
            vN=normalize(mat3(modelMatrix)*normal);
            vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz;
            gl_Position=projectionMatrix*viewMatrix*w;
        }`;

    // ------------------------------------------------------------------- Astres
    function halo(rayon, couleur, soleil, force, etendue) {
        const s = etendue || 1.14;
        const groupe = new THREE.Group();
        const base = { uC: { value: coul(couleur) }, uSun: soleil, uF: { value: force === undefined ? 1 : force } };
        const dehors = new THREE.Mesh(new THREE.SphereGeometry(rayon * s, 48, 32), new THREE.ShaderMaterial({
            uniforms: Object.assign({ uE: { value: Math.sqrt(1 - 1 / (s * s)) } }, base),
            vertexShader: SOMMETS_MONDE,
            fragmentShader: `
                uniform vec3 uC; uniform vec3 uSun; uniform float uF; uniform float uE; varying vec3 vN; varying vec3 vP;
                void main(){
                    vec3 V=normalize(cameraPosition-vP);
                    float k=clamp(-dot(normalize(vN),V)/uE,0.,1.);
                    float jour=smoothstep(-.35,.45,dot(normalize(vN),normalize(uSun-vP)));
                    gl_FragColor=vec4(uC*pow(k,3.2)*jour*1.5*uF,1.);
                }`,
            side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false
        }));
        const bord = new THREE.Mesh(new THREE.SphereGeometry(rayon * 1.006, 64, 48), new THREE.ShaderMaterial({
            uniforms: base, vertexShader: SOMMETS_MONDE,
            fragmentShader: `
                uniform vec3 uC; uniform vec3 uSun; uniform float uF; varying vec3 vN; varying vec3 vP;
                void main(){
                    vec3 V=normalize(cameraPosition-vP);
                    float k=pow(1.-clamp(dot(normalize(vN),V),0.,1.),3.);
                    float jour=smoothstep(-.2,.5,dot(normalize(vN),normalize(uSun-vP)));
                    gl_FragColor=vec4(uC*k*jour*.9*uF,1.);
                }`,
            blending: THREE.AdditiveBlending, transparent: true, depthWrite: false
        }));
        groupe.add(dehors, bord);
        return groupe;
    }

    function terre(rayon, soleil) {
        const groupe = new THREE.Group();
        const d = astre('terre');
        const surface = new THREE.Mesh(new THREE.SphereGeometry(rayon, 96, 64), new THREE.ShaderMaterial({
            uniforms: {
                uJour: { value: tex(d.texture) }, uNuit: { value: tex(d.nightTexture) },
                uMer: { value: tex(d.specularTexture, false) }, uRelief: { value: tex(d.normalTexture, false) },
                uSun: soleil, uAlerte: { value: 0 }
            },
            vertexShader: `
                varying vec3 vN; varying vec3 vT; varying vec3 vB; varying vec3 vP; varying vec2 vUv;
                void main(){
                    vUv=uv; mat3 m=mat3(modelMatrix);
                    vec3 t=normalize(vec3(normal.z,0.,-normal.x)+vec3(1e-5,0.,0.));
                    vN=normalize(m*normal); vT=normalize(m*t); vB=normalize(m*cross(normal,t));
                    vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz;
                    gl_Position=projectionMatrix*viewMatrix*w;
                }`,
            fragmentShader: `
                uniform sampler2D uJour; uniform sampler2D uNuit; uniform sampler2D uMer; uniform sampler2D uRelief;
                uniform vec3 uSun; uniform float uAlerte;
                varying vec3 vN; varying vec3 vT; varying vec3 vB; varying vec3 vP; varying vec2 vUv;
                vec3 lin(vec3 c){return pow(c,vec3(2.2));}
                void main(){
                    vec3 r=texture2D(uRelief,vUv).xyz*2.-1.;
                    vec3 N0=normalize(vN);
                    vec3 N=normalize(vT*r.x*.8+vB*r.y*.8+vN*r.z);
                    vec3 L=normalize(uSun-vP), V=normalize(cameraPosition-vP);
                    float brut=dot(N0,L);
                    float dif=max(dot(N,L),0.)*smoothstep(-.12,.12,brut);
                    vec3 sol=lin(texture2D(uJour,vUv).rgb);
                    float mer=texture2D(uMer,vUv).r;
                    vec3 c=sol*dif*2.1;
                    c+=vec3(1.,.42,.16)*sol*smoothstep(-.12,.06,brut)*(1.-smoothstep(.06,.32,brut))*.55;
                    float spec=pow(max(dot(reflect(-L,N0),V),0.),22.)*mer*smoothstep(0.,.2,brut);
                    c+=vec3(1.,.9,.72)*spec*.42;
                    vec3 villes=lin(texture2D(uNuit,vUv).rgb);
                    c+=villes*vec3(1.35,1.,.62)*3.2*smoothstep(.1,-.16,brut);
                    c+=sol*vec3(.012,.018,.04);
                    c+=vec3(1.,.12,.04)*uAlerte*pow(1.-max(dot(N0,V),0.),1.5);
                    gl_FragColor=vec4(c,1.);
                }`
        }));
        const nuages = new THREE.Mesh(new THREE.SphereGeometry(rayon * 1.008, 72, 48), new THREE.ShaderMaterial({
            uniforms: { uNuages: { value: tex(d.cloudsTexture, false) }, uSun: soleil },
            vertexShader: SOMMETS_MONDE,
            fragmentShader: `
                uniform sampler2D uNuages; uniform vec3 uSun; varying vec3 vN; varying vec3 vP; varying vec2 vUv;
                void main(){
                    float a=texture2D(uNuages,vUv).a;
                    float l=dot(normalize(vN),normalize(uSun-vP));
                    vec3 c=mix(vec3(1.,.45,.2),vec3(1.),smoothstep(0.,.35,l))*smoothstep(-.1,.7,l)*1.7+vec3(.006,.009,.018);
                    gl_FragColor=vec4(c,a*.92);
                }`,
            transparent: true, depthWrite: false
        }));
        nuages.renderOrder = 1;
        const air = halo(rayon, '#5fa8ff', soleil, 1.15, 1.13);
        air.children.forEach(m => { m.renderOrder = 2; });
        groupe.add(surface, nuages, air);
        return { groupe, surface, nuages, air };
    }

    function anneaux(rayon, soleil, centre) {
        const int = rayon * 1.24, ext = rayon * 2.32;
        const geo = new THREE.RingGeometry(int, ext, 160, 1);
        const pos = geo.attributes.position, uv = geo.attributes.uv, v = new THREE.Vector3();
        for (let k = 0; k < pos.count; k++) {
            v.fromBufferAttribute(pos, k);
            uv.setXY(k, (v.length() - int) / (ext - int), 0.5);
        }
        const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
            uniforms: { uT: { value: tex('textures/2k_saturn_ring_alpha.png') }, uSun: soleil, uCentre: { value: centre }, uR: { value: rayon } },
            vertexShader: SOMMETS_MONDE,
            fragmentShader: `
                uniform sampler2D uT; uniform vec3 uSun; uniform vec3 uCentre; uniform float uR;
                varying vec3 vP; varying vec2 vUv;
                void main(){
                    vec4 t=texture2D(uT,vUv);
                    vec3 L=normalize(uSun-vP), oc=uCentre-vP;
                    float b=dot(oc,L); float d=length(oc-L*b);
                    float ombre=b>0.?smoothstep(uR*.94,uR*1.03,d):1.;
                    gl_FragColor=vec4(pow(t.rgb,vec3(2.2))*vec3(1.25,1.12,.92)*mix(.03,1.35,ombre),t.a);
                }`,
            transparent: true, side: THREE.DoubleSide, depthWrite: false
        }));
        mesh.rotation.x = -Math.PI / 2;
        return mesh;
    }

    function soleil(rayon) {
        const groupe = new THREE.Group();
        const boule = new THREE.Mesh(new THREE.SphereGeometry(rayon, 64, 48), new THREE.ShaderMaterial({
            uniforms: { uT: horloge, uMap: { value: tex('textures/2k_sun.jpg') } },
            vertexShader: SOMMETS_MONDE,
            fragmentShader: BRUIT + `
                uniform float uT; uniform sampler2D uMap; varying vec3 vN; varying vec3 vP; varying vec3 vO; varying vec2 vUv;
                void main(){
                    vec3 o=normalize(vO);
                    float n=bruit(o*2.6+vec3(0.,uT*.035,uT*.02));
                    float g=bruit(o*9.+vec3(uT*.09,n*.8,0.));
                    float a=texture2D(uMap,vUv+vec2(uT*.0006,0.)+n*.012).r;
                    float b=texture2D(uMap,vUv*vec2(2.,2.)-vec2(uT*.0011,0.)+g*.006).r;
                    float e=clamp(a*.6+b*.4+n*.16+g*.1-.12,0.,1.);
                    float bord=clamp(dot(normalize(vN),normalize(cameraPosition-vP)),0.,1.);
                    vec3 c=mix(vec3(.75,.06,.005),vec3(1.,.34,.05),smoothstep(.1,.5,e));
                    c=mix(c,vec3(1.,.78,.38),smoothstep(.45,.95,e));
                    c*=.75+1.9*pow(e,2.);
                    c+=vec3(1.,.36,.08)*pow(1.-bord,2.2)*1.3;
                    gl_FragColor=vec4(c*1.25,1.);
                }`
        }));
        const couronne = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
            uniforms: { uT: horloge, uR: { value: rayon }, uE: { value: rayon * 6 } },
            vertexShader: `
                uniform float uE; varying vec2 vQ;
                void main(){ vQ=position.xy; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy*uE; gl_Position=projectionMatrix*c; }`,
            fragmentShader: `
                uniform float uT; uniform float uR; uniform float uE; varying vec2 vQ;
                void main(){
                    float d=length(vQ)*uE/uR; if(d>6.) discard;
                    float a=atan(vQ.y,vQ.x);
                    float ray=.5+.5*sin(a*7.+sin(a*3.+uT*.07)*2.2+uT*.05);
                    ray=ray*.6+.4*(.5+.5*sin(a*17.-uT*.09+sin(a*5.)*1.7));
                    float h=max(d-1.,0.);
                    float f=.62*exp(-h*3.4)+.17*exp(-h*1.1)*(.55+.9*ray)+.02*exp(-h*.5);
                    f*=smoothstep(6.,3.5,d);
                    gl_FragColor=vec4(mix(vec3(1.,.35,.08),vec3(1.,.74,.4),exp(-h*2.))*f*1.5,1.);
                }`,
            blending: THREE.AdditiveBlending, transparent: true, depthWrite: false
        }));
        couronne.frustumCulled = false;
        groupe.add(boule, couronne);
        groupe.userData = { boule, couronne };
        return groupe;
    }

    // Planète, Lune : texture réelle, relief léger, halo pour celles qui ont une atmosphère
    function planete(id, rayon, soleilU) {
        const chemins = { lune: 'textures/2k_moon.jpg' };
        const chemin = chemins[id] || astre(id).texture;
        const mat = new THREE.MeshStandardMaterial({ map: tex(chemin), roughness: 1, metalness: 0 });
        if (id === 'lune' || id === 'mercure' || id === 'mars') {
            mat.bumpMap = tex(chemin);
            mat.bumpScale = rayon * 0.012;
        }
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(rayon, 72, 48), mat);
        const forces = { venus: 1, mars: 0.5, jupiter: 0.45, saturne: 0.45, uranus: 0.75, neptune: 0.95 };
        const air = forces[id] ? halo(rayon, COULEURS[id], soleilU, forces[id], 1.09) : null;
        return { mesh, air };
    }

    // -------------------------------------------------------------------- Ciel
    let geoEtoiles, matEtoiles;
    function ciel(lumiere) {
        if (!geoEtoiles) {
            const n = 4200, p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n * 2);
            const palette = [[1, 1, 1], [0.7, 0.82, 1], [1, 0.9, 0.72], [1, 0.72, 0.5]];
            for (let i = 0; i < n; i++) {
                const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, q = Math.sqrt(1 - u * u);
                p.set([1500 * q * Math.cos(a), 1500 * u, 1500 * q * Math.sin(a)], i * 3);
                c.set(palette[Math.floor(Math.random() * 4)], i * 3);
                s.set([0.25 + 2.6 * Math.pow(Math.random(), 9), Math.random() * 6.28], i * 2);
            }
            geoEtoiles = new THREE.BufferGeometry();
            geoEtoiles.setAttribute('position', new THREE.BufferAttribute(p, 3));
            geoEtoiles.setAttribute('teinte', new THREE.BufferAttribute(c, 3));
            geoEtoiles.setAttribute('eclat', new THREE.BufferAttribute(s, 2));
            matEtoiles = new THREE.ShaderMaterial({
                uniforms: { uT: horloge, uPx: { value: 1 } },
                vertexShader: `
                    attribute vec3 teinte; attribute vec2 eclat; uniform float uT; uniform float uPx; varying vec3 vC;
                    void main(){
                        vC=teinte*eclat.x*(.86+.14*sin(uT*1.3+eclat.y));
                        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
                        gl_PointSize=(1.5+eclat.x*1.1)*uPx;
                    }`,
                fragmentShader: `
                    varying vec3 vC;
                    void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vC*smoothstep(1.,.1,d),1.); }`,
                blending: THREE.AdditiveBlending, transparent: true, depthWrite: false
            });
        }
        const groupe = new THREE.Group();
        const voie = new THREE.Mesh(new THREE.SphereGeometry(1600, 48, 32), new THREE.MeshBasicMaterial({
            map: tex('textures/2k_stars_milky_way.jpg'), side: THREE.BackSide, depthWrite: false, fog: false
        }));
        voie.material.color.setScalar(lumiere === undefined ? 0.55 : lumiere);
        voie.rotation.set(1.05, 0.4, 0.3);
        voie.renderOrder = -20;
        const etoiles = new THREE.Points(geoEtoiles, matEtoiles);
        etoiles.renderOrder = -19;
        groupe.add(voie, etoiles);
        groupe.userData = { voie, etoiles };
        return groupe;
    }

    // ------------------------------------------------- Halo lumineux + tonalité
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const camEcran = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const sceneEcran = new THREE.Scene();
    const quad = new THREE.Mesh(tri, null);
    quad.frustumCulled = false;
    sceneEcran.add(quad);

    const passe = (uniforms, fragment) => new THREE.ShaderMaterial({
        uniforms, depthTest: false, depthWrite: false,
        vertexShader: 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
        fragmentShader: 'varying vec2 vUv;' + fragment
    });

    function creerPost() {
        const matSeuil = passe({ t: { value: null }, d: { value: new THREE.Vector2() }, seuil: { value: 1 } }, `
            uniform sampler2D t; uniform vec2 d; uniform float seuil;
            void main(){
                vec3 c=min(texture2D(t,vUv+d*vec2(-1.,-1.)).rgb,vec3(9.))+min(texture2D(t,vUv+d*vec2(1.,-1.)).rgb,vec3(9.))
                      +min(texture2D(t,vUv+d*vec2(-1.,1.)).rgb,vec3(9.))+min(texture2D(t,vUv+d*vec2(1.,1.)).rgb,vec3(9.));
                c*=.25; float l=max(c.r,max(c.g,c.b));
                gl_FragColor=vec4(c*smoothstep(.7*seuil,1.5*seuil,l),1.);
            }`);
        const matFlou = passe({ t: { value: null }, d: { value: new THREE.Vector2() } }, `
            uniform sampler2D t; uniform vec2 d;
            void main(){
                vec3 c=texture2D(t,vUv).rgb*.227;
                c+=(texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.3162;
                c+=(texture2D(t,vUv+d*3.231).rgb+texture2D(t,vUv-d*3.231).rgb)*.0703;
                gl_FragColor=vec4(c,1.);
            }`);
        const matFinal = passe({
            t: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, b3: { value: null },
            uT: horloge, uExpo: { value: 1 }, uAspect: { value: 1 }
        }, `
            uniform sampler2D t; uniform sampler2D b0; uniform sampler2D b1; uniform sampler2D b2; uniform sampler2D b3;
            uniform float uT; uniform float uExpo; uniform float uAspect;
            void main(){
                vec3 c=texture2D(t,vUv).rgb;
                c+=texture2D(b0,vUv).rgb*.30+texture2D(b1,vUv).rgb*.26+texture2D(b2,vUv).rgb*.24+texture2D(b3,vUv).rgb*.22;
                c*=uExpo;
                c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
                c=pow(c,vec3(1./2.2));
                vec2 q=(vUv-.5)*vec2(min(uAspect,1.6),1.);
                c*=1.-dot(q,q)*.38;
                c+=(fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.018;
                gl_FragColor=vec4(c,1.);
            }`);
        const rt = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false });
        const etages = [0, 1, 2, 3].map(() => ({ a: rt(), b: rt() }));
        return { matSeuil, matFlou, matFinal, etages };
    }

    function plein(mat, vers) {
        quad.material = mat;
        renderer.setRenderTarget(vers);
        renderer.render(sceneEcran, camEcran);
    }

    function dimensionner(w, h, r) {
        largeur = w; hauteur = h; ratio = r;
        renderer.setPixelRatio(r);
        renderer.setSize(w, h, false);
        const L = Math.max(4, Math.floor(w * r)), H = Math.max(4, Math.floor(h * r));
        cible.setSize(L, H);
        post.etages.forEach((e, i) => {
            const k = 4 << i;
            e.a.setSize(Math.max(2, L / k | 0), Math.max(2, H / k | 0));
            e.b.setSize(Math.max(2, L / k | 0), Math.max(2, H / k | 0));
        });
        if (matEtoiles) matEtoiles.uniforms.uPx.value = Math.max(1, r);
    }

    function dessiner(scene, camera, options) {
        const o = options || {};
        renderer.setRenderTarget(cible);
        renderer.clear();
        renderer.render(scene, camera);

        const { matSeuil, matFlou, matFinal, etages } = post;
        matSeuil.uniforms.t.value = cible.texture;
        matSeuil.uniforms.d.value.set(1 / cible.width, 1 / cible.height);
        matSeuil.uniforms.seuil.value = o.seuil || 1;
        plein(matSeuil, etages[0].a);
        etages.forEach((e, i) => {
            const source = i === 0 ? e.a : etages[i - 1].a;
            matFlou.uniforms.t.value = source.texture;
            matFlou.uniforms.d.value.set(1 / source.width, 0);
            plein(matFlou, e.b);
            matFlou.uniforms.t.value = e.b.texture;
            matFlou.uniforms.d.value.set(0, 1 / e.b.height);
            plein(matFlou, e.a);
        });
        const u = matFinal.uniforms;
        u.t.value = cible.texture;
        u.b0.value = etages[0].a.texture; u.b1.value = etages[1].a.texture;
        u.b2.value = etages[2].a.texture; u.b3.value = etages[3].a.texture;
        u.uExpo.value = o.expo || 1;
        u.uAspect.value = largeur / hauteur;
        plein(matFinal, null);
    }

    // --------------------------------------------- Qualité adaptée à la machine
    const paliers = [1.5, 1.25, 1, 0.8, 0.65];
    let palier = 0, cumul = 0, nb = 0, repos = 1.5;
    const ratioCourant = () => Math.min(window.devicePixelRatio || 1, paliers[palier]);

    function mesurer(dt) {
        if (repos > 0) { repos -= dt; return; }
        if (dt > 0.25) return;
        cumul += dt; nb++;
        if (nb < 50) return;
        const moyenne = cumul / nb;
        cumul = 0; nb = 0;
        if (moyenne > 0.025 && palier < paliers.length - 1) {
            const avant = ratioCourant();
            while (palier < paliers.length - 1 && ratioCourant() >= avant) palier++;
            repos = 1;
            ajuster();
        }
    }

    function ajuster() {
        dimensionner(window.innerWidth, window.innerHeight, ratioCourant());
    }

    function init(canvas) {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
        renderer.autoClear = true;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        const options = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, stencilBuffer: true };
        const multi = renderer.capabilities.isWebGL2;
        cible = multi
            ? new THREE.WebGLMultisampleRenderTarget(4, 4, options)
            : new THREE.WebGLRenderTarget(4, 4, options);
        post = creerPost();
        ajuster();
    }

    return {
        manager, tex, coul, horloge, BRUIT, SOMMETS_MONDE,
        halo, terre, anneaux, soleil, planete, ciel,
        init, ajuster, dessiner, mesurer,
        get canvas() { return renderer.domElement; },
        get info() { return { palier, ratio, rendu: renderer.info.render }; }
    };
})();
