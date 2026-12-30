"""Meta simulado para probar publicar.py y publicacion.mjs. Corre en Linux, sin root, sin Docker y sin tocar Instagram: simulated_meta.py 1234567"""
import json, os, pty, select, shutil, signal, subprocess, sys, tempfile, threading, time, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

AQUI = os.path.dirname(os.path.abspath(__file__)); PARTE = sys.argv[1]
RAIZ = os.path.dirname(os.path.dirname(AQUI)); TMP = tempfile.mkdtemp(prefix='meta-simulado-')
VOL = DENTRO = f'{TMP}/vol'
EST, BASE, UID, GID = f'{VOL}/estudio', f'{TMP}/base', os.getuid(), os.getgid()
OK, ID, DIA = 'EAA' + 'b' * 180, '17840000000000000', '2026-12-30'
PUBLICA = ['instagram_basic', 'instagram_content_publish', 'public_profile']
modo, cont, salidas, textos, llamadas = {}, {}, [], {}, []
VIDEO = os.urandom(300000)
TEXTO = 'Unas IA organizaron una boda 💍🤖\n\nPrueba con acentos: ñ á ü «hija» 3,000%\n\n#inteligenciaartificial'


class Meta(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def di(self, cod, d):
        b = json.dumps(d).encode(); self.send_response(cod); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def mal(self, code, msg, http=400, **x): self.di(http, {'error': {'message': msg, 'code': code, **x}})
    def clave(self):
        t = self.headers.get('Authorization', '').replace('OAuth ', '')
        if t != OK or modo.get('vencida'): self.mal(190, f'Error validating access token: {t}', 401); return False
        return True
    def aire(self):
        try: return None if modo.get('aire_caido') else open(f'{BASE}/al-aire/video.mp4', 'rb').read()
        except FileNotFoundError: return None
    def do_HEAD(self): v = self.aire(); self.send_response(200 if v else 404); self.send_header('Content-Length', str(len(v or b''))); self.end_headers()
    def descarga(self, k, url):
        if modo.get('tarda'): time.sleep(modo['tarda'])
        if modo.get('al_subir'): modo.pop('al_subir')()
        if modo.get('enlace_falla', 0) > 0: modo['enlace_falla'] -= 1; cont[k]['estado'] = 'ERROR'; return
        v = urllib.request.urlopen(url).read(); cont[k].update(estado='FINISHED', bytes=v)
    def do_GET(self):
        if self.path.startswith('/aire/'): v = self.aire(); self.send_response(200 if v else 404); self.send_header('Content-Length', str(len(v or b''))); self.end_headers(); self.wfile.write(v or b''); return
        u = urlparse(self.path); q = {k: v[0] for k, v in parse_qs(u.query).items()}; r = u.path.replace('/v27.0/', ''); llamadas.append('GET ' + r)
        if not self.clave(): return
        if r == 'me/permissions': return self.di(200, {'data': [{'permission': p, 'status': 'granted'} for p in modo.get('permisos', PUBLICA)]})
        if r == 'me/assigned_instagram_accounts':
            if modo.get('lista') == 'error': return self.mal(200, 'Requires business_management permission')
            return self.di(200, {'data': [{'id': '9', 'username': 'otra_cuenta'}] if modo.get('lista') == 'otra' else [{'id': ID, 'username': 'cuenta_de_prueba'}]})
        if r == ID: return self.mal(100, 'Object does not exist', error_subcode=33) if modo.get('sin_asignar') else self.di(200, {'username': 'cuenta_de_prueba', 'id': ID})
        if r == f'{ID}/media': return self.di(200, {'data': [{'caption': textos[x], 'permalink': f'https://www.instagram.com/reel/{x}/'} for x in reversed(salidas)] if not modo.get('perfil_tarda') else []})
        if r in cont:
            c = cont[r]
            if c['estado'] == 'PUBLISHED' and modo.get('retraso', 0) > 0: modo['retraso'] -= 1; return self.di(200, {'status_code': 'FINISHED'})
            if modo.get('error_video'): return self.di(200, {'status_code': 'ERROR', 'status': 'Error: Media upload has failed with error code 2207026'})
            if modo.get('revisando', 0) > 0: modo['revisando'] -= 1; return self.di(200, {'status_code': 'IN_PROGRESS'})
            return self.di(200, {'status_code': c['estado'], 'status': 'ok'})
        if r in salidas: return self.mal(2, 'temporal', 500) if modo.get('sin_enlace') else self.di(200, {'permalink': f'https://www.instagram.com/reel/{r}/'})
        self.mal(100, 'Unknown path ' + r)
    def do_POST(self):
        cuerpo = self.rfile.read(int(self.headers.get('Content-Length', 0))); r = self.path if 'upload' in self.path else self.path.replace('/v27.0/', ''); llamadas.append('POST ' + r.split('/')[-1][:14] if 'upload' not in r else 'POST subida')
        if not self.clave(): return
        if r == f'{ID}/media':
            q = {k: v[0] for k, v in parse_qs(cuerpo.decode()).items()}; k = f'1790000000{len(cont):04d}'
            cont[k] = {'estado': 'IN_PROGRESS', **q}
            if q.get('video_url'): threading.Thread(target=self.descarga, args=(k, q['video_url'])).start()
            return self.di(200, {'id': k, 'uri': 'x'})
        if r.startswith('/ig-api-upload/'):
            k = r.split('/')[-1]
            if modo.get('tarda'): time.sleep(modo['tarda'])
            if modo.get('al_subir'): modo.pop('al_subir')()
            if modo.get('sube_falla', 0) > 0: modo['sube_falla'] -= 1; return self.di(400, {'debug_info': {'retriable': False, 'type': 'ProcessingFailedError', 'message': 'Request processing failed'}})
            assert self.headers['offset'] == '0' and int(self.headers['file_size']) == len(cuerpo)
            cont[k].update(estado='FINISHED', bytes=cuerpo); return self.di(200, {'success': True})
        if r == f'{ID}/media_publish':
            k = parse_qs(cuerpo.decode())['creation_id'][0]; m = modo.get('publica')
            if m == 'niega': return self.mal(9, 'Application request limit reached', error_user_msg='Llegaste al límite de publicaciones')
            if m == '500_no': modo.pop('publica'); return self.mal(2, 'Service temporarily unavailable', 500, is_transient=True)
            if cont[k]['estado'] == 'PUBLISHED': return self.mal(24, 'The requested resource does not exist: already published')
            assert cont[k]['estado'] == 'FINISHED'
            cont[k]['estado'] = 'PUBLISHED'; salidas.append(f'99{len(salidas):03d}'); textos[salidas[-1]] = cont[k]['caption']
            if m == '500_si': modo.pop('publica'); return self.mal(2, 'Service temporarily unavailable', 500)
            if m == 'corta': modo.pop('publica'); self.connection.close(); return
            if m == 'mata': modo.pop('publica'); os.kill(modo['pid'], signal.SIGKILL); time.sleep(.2); return
            return self.di(200, {'id': salidas[-1]})
        self.mal(100, 'Unknown path ' + r)


srv = ThreadingHTTPServer(('127.0.0.1', 0), Meta); srv.handle_error = lambda *a: None; threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}'
def entorno(hora='07:08', **x): return {**os.environ, 'API': URL, 'SUBE': URL, 'AIRE': URL + '/aire', 'BASE': BASE, 'ESTUDIO': EST, 'PAUSA': '0', 'ESPERA': '0.03', 'DESCANSO': '0', 'FECHA': DIA, 'HORA': hora, 'PYTHONIOENCODING': 'utf8', 'LANG': 'C.UTF-8', 'INSTAGRAM_ACCOUNT': 'cuenta_de_prueba', **x}
def lanza(orden, hora='07:08', **x): return subprocess.Popen([sys.executable, f'{RAIZ}/publisher/publicar.py', orden], env=entorno(hora, **x), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
def corre(orden, hora='07:08', **x):
    p = lanza(orden, hora, **x); s = p.communicate(timeout=60)[0].decode(); return s, p.returncode
def pega(clave, orden='conectar'):
    pid, fd = pty.fork()
    if not pid: os.execvpe(sys.executable, [sys.executable, f'{RAIZ}/publisher/publicar.py', orden], entorno())
    sal, puesta, fin = b'', False, time.time() + 30
    while time.time() < fin:
        if select.select([fd], [], [], .3)[0]:
            try: x = os.read(fd, 65536)
            except OSError: break
            if not x: break
            sal += x
            if b'Clave: ' in sal and not puesta: puesta = True; time.sleep(.05); os.write(fd, (clave + '\n').encode())
    cod = os.waitstatus_to_exitcode(os.waitpid(pid, 0)[1]); return sal.decode('utf8', 'replace').replace('\r', ''), cod
def node(que, hora='07:08', minutos='0.2', **x):
    e = {'FECHA': DIA, 'HORA': hora, 'CADA_SEG': '0.2', 'ESPERA_MIN': minutos, **x}
    p = subprocess.run(['node', 'estudio/scripts/publicacion.mjs', *([que] if que else [])], cwd=DENTRO, env={**os.environ, **e}, capture_output=True, stdin=subprocess.DEVNULL, timeout=90)
    return (p.stdout + p.stderr).decode()
def pon(ruta, txt, hace=0):
    p = f'{EST}/{ruta}'; os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'wb') as f: f.write(txt if isinstance(txt, bytes) else txt.encode())
    os.chown(p, UID, GID); os.chown(os.path.dirname(p), UID, GID)
    if hace: t = time.time() - hace; os.utime(p, (t, t))
def limpio(video=True, auto=True, conectado=True, **m):
    """Estudio nuevo. La clave se guardó hace un día y el video se terminó hace una hora, salvo que se diga otra cosa."""
    shutil.rmtree(EST, ignore_errors=True); shutil.rmtree(BASE, ignore_errors=True); os.makedirs(BASE, 0o700); modo.clear(); cont.clear(); salidas.clear(); llamadas.clear()
    for d in ('dia', 'guia', 'listo', 'scripts'): os.makedirs(f'{EST}/{d}')
    for f in ('comun.mjs', 'publicacion.mjs'): shutil.copy(f'{RAIZ}/scripts/{f}', f'{EST}/scripts/{f}')
    if video: pon(f'listo/{DIA}/texto.txt', TEXTO + '\n'); pon(f'listo/{DIA}/guion.json', json.dumps({'escenas': [{'titulo': '¡Organizaron *una boda*!'}]})); pon(f'listo/{DIA}/video.mp4', VIDEO, 3600)
    if auto: pon('guia/PUBLICACION.txt', 'automatica\n')
    if conectado: guarda_clave(86400)
    pon('dia/publicador.json', json.dumps({'conectado': conectado}))
    subprocess.run(['chown', '-R', f'{UID}:{GID}', VOL]); modo.update(m)
def guarda_clave(hace):
    with open(f'{BASE}/publicar.json', 'w') as f: json.dump({'clave': OK, 'id': ID, 'guardado': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(time.time() - hace))}, f)
def lee(p):
    try: return json.load(open(p))
    except (FileNotFoundError, ValueError): return {}
pub = lambda: lee(f'{EST}/listo/{DIA}/publicado.json')
avi = lambda: lee(f'{EST}/dia/publicador.json')
total = [0, 0]
def bien(nombre, cond, extra=''):
    total[0] += 1; total[1] += not cond
    print(('BIEN  ' if cond else 'MAL   ') + nombre + ('' if cond else f'   >>> {extra}'), flush=True)


def seccion_1():
    limpio(conectado=False)
    s, c = corre('turno'); bien('sin clave no hace nada ni llama a Meta', not llamadas and not s and c == 0 and avi().get('conectado') is False, (s, c, llamadas, avi()))
    s, c = pega('EAA' + 'x' * 180); bien('clave falsa: no la guarda y no la enseña', 'No guardé nada' in s and not os.path.exists(f'{BASE}/publicar.json') and 'xxxxx' not in s and c, s)
    modo['permisos'] = ['instagram_basic', 'instagram_manage_insights']; s, c = pega(OK); bien('clave de solo lectura: dice qué permiso falta', 'instagram_content_publish' in s and not os.path.exists(f'{BASE}/publicar.json'), s)
    modo['permisos'] = PUBLICA + ['ads_management']; s, c = pega(OK); bien('clave que puede hacer de más: la rechaza', 'de más' in s and not os.path.exists(f'{BASE}/publicar.json'), s)
    modo.clear(); modo.update(lista='otra', sin_asignar=True); s, c = pega(OK); bien('clave de otra cuenta: queda apartada, no conecta', 'apartada' in s and os.path.exists(f'{BASE}/publicar-pendiente.json') and not os.path.exists(f'{BASE}/publicar.json'), s)
    modo.clear(); s, c = corre('reintentar'); bien('reintentar la conecta sin pegarla otra vez', 'Listo, conectado' in s and avi().get('conectado') is True and not os.path.exists(f'{BASE}/publicar-pendiente.json'), s)
    bien('la clave solo la lee root y no llega al estudio ni a la bitácora', os.stat(f'{BASE}/publicar.json').st_mode & 0o777 == 0o600 and subprocess.run(['grep', '-rl', 'EAAbbb', EST, f'{BASE}/publicar.log'], capture_output=True).stdout == b'')
    s, c = corre('turno'); bien('clave puesta DESPUÉS del video: ese día no sale solo', not salidas, (s, salidas))
    pon('dia/publicar-ya.txt', DIA); limpio_ya = corre('turno', '09:40'); bien('...pero si el dueño lo pide, sí', len(salidas) == 1 and pub().get('hecho') == '09:40', (limpio_ya, pub()))
    limpio(conectado=False); pon('dia/publicar-ya.txt', DIA); corre('turno'); s, c = pega(OK); bien('caso de hoy: pedido antes de conectar, avisa que sale solo', 'sale solo en unos minutos' in s and not salidas, s)
    corre('turno', '09:10'); bien('caso de hoy: al minuto siguiente sale una vez', len(salidas) == 1 and pub().get('link', '').startswith('https://www.instagram.com/reel/'), (salidas, pub(), avi()))
    limpio(conectado=False, lista='error'); open(f'{BASE}/cuenta-id', 'w').write(ID); s, c = pega(OK); bien('si Meta no lista la cuenta, usa el número anotado', 'Listo, conectado' in s, s)


def seccion_2():
    limpio(); corre('turno', '07:07'); bien('7:07 todavía no', not salidas and not llamadas, llamadas)
    s, c = corre('turno', '07:08'); k = next(iter(cont.values()), {})
    bien('7:08 sale', len(salidas) == 1 and pub() == {'hecho': '07:08', 'link': 'https://www.instagram.com/reel/99000/'}, (s, pub()))
    bien('video, texto y etiqueta de IA llegan completos', k.get('bytes') == VIDEO and k.get('caption') == TEXTO and k.get('is_ai_generated') == 'true' and k.get('media_type') == 'REELS', {x: k.get(x) for x in k if x != 'bytes'})
    e = os.stat(f'{EST}/listo/{DIA}/publicado.json'); bien('publicado.json queda a nombre del agente', (e.st_uid, e.st_gid, e.st_mode & 0o777) == (UID, GID, 0o644), e)
    llamadas.clear(); [corre('turno', h) for h in ('07:09', '08:00', '09:59')]; bien('no sale otra vez', len(salidas) == 1 and not llamadas, llamadas)
    os.remove(f'{EST}/listo/{DIA}/publicado.json'); corre('turno', '07:12'); bien('si se borra publicado.json, lo repone sin publicar', len(salidas) == 1 and pub().get('hecho') == '07:08', pub())
    limpio(); corre('turno', '10:00'); bien('10:00 ya no sale solo', not salidas)
    pon('dia/publicar-ya.txt', DIA); corre('turno', '15:30'); bien('"ya" sale a cualquier hora', len(salidas) == 1)
    limpio(); pon('dia/publicar-ya.txt', '2026-12-29'); corre('turno', '06:00'); bien('un "ya" de ayer no cuenta', not salidas)
    limpio(auto=False); corre('turno'); bien('con lo automático apagado no sale', not salidas)
    limpio(); pon('dia/hoy-no.txt', DIA + '\n'); pon('dia/publicar-ya.txt', DIA); corre('turno'); bien('"hoy no" gana siempre', not salidas and not llamadas)
    limpio(); pon('dia/hoy-no.txt', '2026-12-29'); corre('turno'); bien('un "hoy no" de ayer no estorba', len(salidas) == 1)
    limpio(video=False); corre('turno'); bien('sin video no hace nada', not llamadas)


def seccion_3():
    limpio(); modo['al_subir'] = lambda: pon('dia/hoy-no.txt', DIA); s, c = corre('turno'); bien('"hoy no" mientras sube: no sale', not salidas and not pub().get('hecho') and 'frenaron' in s, s)
    limpio(); modo['al_subir'] = lambda: shutil.move(f'{EST}/listo/{DIA}', f'{EST}/listo/anterior'); corre('turno'); bien('pidió un cambio mientras sube: no sale el viejo', not salidas)
    limpio(); modo['al_subir'] = lambda: pon(f'listo/{DIA}/video.mp4', b'otro video' * 9000); corre('turno'); bien('video reemplazado mientras sube: no sale el viejo', not salidas)
    corre('turno', '07:30'); bien('...y al minuto sale el nuevo', len(salidas) == 1 and list(cont.values())[-1]['bytes'] == b'otro video' * 9000)


def seccion_4():
    limpio(); corre('turno'); bien('sale por enlace a la primera y luego quita el enlace', len(salidas) == 1 and len(cont) == 1 and 'video_url' in next(iter(cont.values())) and not os.path.exists(f'{BASE}/al-aire'), cont.keys())
    limpio(aire_caido=True); s, c = corre('turno'); bien('el enlace no abre: la directa lo salva', len(salidas) == 1 and 'por_enlace: el video no se alcanzó a ver' in s and list(cont.values())[-1]['bytes'] == VIDEO, s)
    limpio(enlace_falla=1); s, c = corre('turno'); bien('Meta no pudo con el enlace: la directa lo salva', len(salidas) == 1 and 'no aceptó el video' in s and list(cont.values())[-1]['bytes'] == VIDEO, s)
    limpio(aire_caido=True, sube_falla=3); s, c = corre('turno'); bien('las dos vías fallan varias veces y luego sale una sola vez', len(salidas) == 1 and s.count('Request processing failed') == 3, s)
    limpio(aire_caido=True, sube_falla=4); corre('turno', '07:08'); a = avi(); bien('8 fallas: no se rinde todavía', not salidas and a.get('error') and a.get('final') is False, a)
    corre('turno', '07:18'); bien('...y en la siguiente vuelta sale', len(salidas) == 1 and not avi().get('error'), avi())
    limpio(aire_caido=True, sube_falla=4); corre('turno', '07:08', DESCANSO='600'); llamadas.clear(); corre('turno', '07:09', DESCANSO='600'); bien('entre vueltas descansa 10 minutos', not llamadas, llamadas)
    limpio(aire_caido=True, sube_falla=999); [corre('turno', f'07:{m}') for m in ('08', '18', '28')]; a = avi(); llamadas.clear(); corre('turno', '07:38'); bien('a la tercera vuelta se rinde y avisa', a.get('final') is True and len(cont) == 12 and 'Request processing failed' in a['error'] and not llamadas and not salidas, a)
    modo.clear(); time.sleep(1.1); pon('dia/publicar-ya.txt', DIA); corre('turno', '09:00'); bien('si lo pide otra vez, vuelve a intentar y sale', len(salidas) == 1, avi())
    limpio(revisando=5); corre('turno'); bien('espera a que Instagram revise el video', len(salidas) == 1)
    limpio(error_video=True); corre('turno'); a = avi(); bien('Instagram rechaza el video: se detiene y dice por qué', a.get('final') is True and '2207026' in a['error'] and not salidas, a)
    limpio(publica='niega'); corre('turno'); a = avi(); bien('Instagram no deja publicar: se detiene y dice por qué', a.get('final') is True and 'límite' in a['error'] and not salidas, a)
    for m in ('corta', '500_si'):
        limpio(publica=m); s, c = corre('turno'); bien(f'se pierde la respuesta ({m}): reconoce que sí salió, sin repetir', len(salidas) == 1 and pub().get('link') == 'https://www.instagram.com/reel/99000/', (s, pub(), salidas))
    limpio(publica='500_no'); corre('turno'); bien('tropiezo sin publicar: reintenta y sale una vez', len(salidas) == 1 and pub().get('hecho'))
    limpio(publica='500_si', retraso=2, perfil_tarda=True); s, c = corre('turno'); s2, c = corre('turno', '07:18'); bien('Meta tarda en admitir que salió: nunca sale dos veces', len(salidas) == 1 and pub().get('hecho'), (s, s2, salidas, avi()))
    limpio(publica='500_si', retraso=999); s, c = corre('turno'); bien('el borrador nunca lo admite, pero el perfil ya lo tiene: cuenta como publicado', len(salidas) == 1 and pub().get('link') == 'https://www.instagram.com/reel/99000/', (s, pub(), avi()))
    limpio(); salidas.append('77777'); textos['77777'] = TEXTO.replace('\n\n', '\n'); corre('turno'); bien('si el dueño ya lo subió a mano con ese texto, no lo repite', len(salidas) == 1 and not cont and pub().get('link') == 'https://www.instagram.com/reel/77777/', (salidas, pub()))
    limpio(); salidas.append('77777'); textos['77777'] = 'El reel de ayer, con otro texto'; corre('turno'); bien('...y el de ayer no lo confunde', len(salidas) == 2 and pub().get('hecho'))
    limpio(publica='mata'); p = lanza('turno'); modo['pid'] = p.pid; p.wait(); a = pub(); corre('turno', '07:10'); bien('la VM se apaga justo al publicar: al volver no repite', not a.get('hecho') and len(salidas) == 1 and pub().get('hecho') and pub().get('link'), (a, pub(), salidas))
    limpio(sin_enlace=True); corre('turno'); bien('sin enlace todavía: queda como publicado', len(salidas) == 1 and pub().get('hecho') == '07:08' and 'link' not in pub(), pub())
    limpio(vencida=True); s, c = corre('turno'); a = avi(); t = open(f'{BASE}/publicar.log').read(); bien('clave cancelada: la aparta, avisa y no la enseña', a.get('conectado') is False and a.get('final') is True and 'ya no acepta' in a['error'] and 'bbbb' not in t + s + str(a) and os.path.exists(f'{BASE}/publicar-pendiente.json'), (a, t))
    llamadas.clear(); corre('turno', '07:09'); bien('...y ya no insiste', not llamadas and avi().get('error'), (llamadas, avi()))
    limpio(tarda=1.5); ps = [lanza('turno') for _ in range(3)]; [p.wait() for p in ps]; bien('tres a la vez: solo una publica', len(salidas) == 1 and len(cont) == 1, (salidas, len(cont)))
    limpio(); open(f'{BASE}/publicados.json', 'w').write('{roto'); corre('turno'); bien('registro dañado: no publica para no repetir', not salidas and avi().get('final') is True, avi())
    limpio(); pon(f'listo/{DIA}/publicado.json', '{"intento":"07:10"}'); corre('turno', '09:00'); bien('el intento de hoy por la web no estorba', len(salidas) == 1 and pub().get('hecho') == '09:00', pub())
    limpio(); pon(f'listo/{DIA}/publicado.json', '{"hecho":"07:11","link":"x"}'); corre('turno', '09:00'); bien('si ya salió por otro lado, no repite', not salidas)
    limpio(); s, c = corre('probar'); bien('probar sube un borrador y no publica', 'PRUEBA BIEN' in s and not salidas and len(cont) == 1, s)


def seccion_5():
    SECRETO = f'{TMP}/secreto.txt'; open(SECRETO, 'w').write('no me publiques')
    limpio(); os.remove(f'{EST}/listo/{DIA}/texto.txt'); os.symlink(SECRETO, f'{EST}/listo/{DIA}/texto.txt'); corre('turno'); bien('texto que apunta a otro archivo: no lo lee ni lo publica', not cont and not salidas, cont)
    limpio(); os.symlink(SECRETO, f'{EST}/dia/publicador.json.tmp'); os.symlink(SECRETO, f'{EST}/listo/{DIA}/publicado.json.tmp'); corre('turno'); bien('enlaces en los temporales: no toca el archivo ajeno', open(SECRETO).read() == 'no me publiques' and len(salidas) == 1 and pub().get('hecho'))
    limpio(); shutil.rmtree(f'{EST}/dia'); os.makedirs(f'{TMP}/ajena', exist_ok=True); os.symlink(f'{TMP}/ajena', f'{EST}/dia'); corre('turno'); bien('carpeta que es un enlace: no escribe ahí', not os.listdir(f'{TMP}/ajena'), os.listdir(f'{TMP}/ajena'))
    limpio(); os.remove(f'{EST}/listo/{DIA}/video.mp4'); os.mkfifo(f'{EST}/listo/{DIA}/video.mp4'); s, c = corre('turno'); bien('video que no es un archivo normal: no se queda colgado', not llamadas and c == 0, (s, c))


def seccion_6():
    def cron(seg, hora):
        alto = threading.Event()
        def gira():
            while not alto.is_set(): corre('turno', hora); alto.wait(.4)
        h = threading.Thread(target=gira); h.start(); return lambda: (alto.set(), h.join())
    limpio(tarda=1); alto = cron(1, '07:08'); s = node('aviso'); alto(); bien('aviso: espera y da el mensaje con el enlace', s.strip() == 'MENSAJE:\nPublicado en Instagram: [¡Organizaron una boda!](https://www.instagram.com/reel/99000/)', s)
    s = node('aviso'); bien('aviso otra vez: no repite el mensaje', s.startswith('NO TOCA'), s)
    s = node('ya'); bien('ya, cuando ya salió: no publica de nuevo', s.startswith('YA SE PUBLICÓ') and len(salidas) == 1, s)
    s = node('hoy-no'); bien('hoy-no, cuando ya salió: dice que lo borre él', s.startswith('YA SE PUBLICÓ'), s)
    limpio(); s = node('hoy-no', '06:30'); alto = cron(1, '07:08'); s2 = node('aviso'); alto(); bien('hoy-no: no sale y no molesta', s.startswith('Anotado') and s2.startswith('NO TOCA') and not salidas, (s, s2))
    s = node('hoy-si', '08:00'); alto = cron(1, '08:00'); s2 = node('aviso', '08:00'); alto(); bien('hoy-si: vuelve a salir', 'unos minutos' in s and s2.startswith('MENSAJE:\nPublicado') and len(salidas) == 1, (s, s2))
    limpio(); alto = cron(1, '16:00'); s = node('ya', '16:00'); alto(); bien('ya: lo pide y espera el resultado', s.startswith('MENSAJE:\nPublicado') and len(salidas) == 1, s)
    limpio(); node('ya', '06:10', '0.005'); s = node('hoy-no', '06:11'); node('hoy-si', '06:12'); corre('turno', '06:13'); bien('ya, luego no, luego sí: vuelve a su hora normal', not salidas, salidas)


def seccion_7():
    def cron(seg, hora):
        alto = threading.Event()
        def gira():
            while not alto.is_set(): corre('turno', hora); alto.wait(.4)
        h = threading.Thread(target=gira); h.start(); return lambda: (alto.set(), h.join())
    limpio(publica='niega'); alto = cron(1, '07:08'); s = node('aviso'); alto(); bien('aviso cuando no se pudo: video completo, motivo y texto', s.startswith('NO SALIÓ') and f'{DENTRO}/estudio/listo/{DIA}/video.mp4' in s and 'Motivo: Llegaste al límite de publicaciones.' in s and 'boda 💍' in s, s)
    modo.clear(); time.sleep(1.1); alto = cron(1, '08:00'); s = node('ya', '08:00'); alto(); bien('"inténtalo otra vez": no se confunde con el error viejo', s.startswith('MENSAJE:\nPublicado'), s)
    limpio(auto=False); s = node('aviso'); bien('aviso con lo automático apagado: no molesta', s.startswith('NO TOCA'), s)
    limpio(conectado=False); s = node('aviso'); s2 = node('ya'); bien('sin clave: aviso no molesta y ya lo explica', s.startswith('NO TOCA') and s2.startswith('NO SALIÓ') and 'falta conectar la clave' in s2, (s, s2))
    limpio(vencida=True); alto = cron(1, '07:08'); s = node('aviso'); alto(); bien('clave cancelada: le dice que hay que conectarla', 'ya no acepta la clave' in s and s.startswith('NO SALIÓ'), s)
    limpio(video=False); s = node('aviso'); s2 = node('ya'); bien('sin video: lo dice', s.startswith('MENSAJE:\nHoy no salió reel') and s2.startswith('NO HAY VIDEO'), (s, s2))
    limpio(); s = node('aviso', '10:05'); bien('pasó la hora: no molesta', s.startswith('NO TOCA'), s)
    limpio(); s = node('aviso', '07:08', '0.01'); bien('si se acaba la espera, dice cómo seguir', s.startswith('SIGUE ESPERANDO'), s)
    limpio(); s = node('aviso', '07:08', '1', ATORADO_MIN='0.02'); corre('turno'); bien('si la VM no responde, lo dice y ya no sale después', 'no respondió' in s and not salidas, s)
    limpio(); est = node(''); bien('estado normal', est.startswith('Publicación automática: encendida.') and 'listo, sin publicar' in est, est)
    limpio(conectado=False); est = node('estado'); bien('estado sin clave', 'falta conectar la clave' in est, est)
    s = node('auto-no'); s2 = node('auto-si'); bien('auto-no y auto-si', 'el dueño lo sube a mano' in s and 'todavía falta conectar' in s2, (s, s2))


SECCIONES = {'1': seccion_1, '2': seccion_2, '3': seccion_3, '4': seccion_4, '5': seccion_5, '6': seccion_6, '7': seccion_7}
for n in PARTE: SECCIONES[n]()
shutil.rmtree(TMP, ignore_errors=True)
print(f"parte {PARTE}: {total[0] - total[1]} de {total[0]} bien" + ('. TODO BIEN' if not total[1] else ''))
sys.exit(1 if total[1] else 0)
