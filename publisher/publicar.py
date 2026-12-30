#!/usr/bin/env python3
"""Publica en Instagram el reel que dejó hecho CafeConIA, por la vía oficial de Meta. Corre en la VM como root, fuera del contenedor.

  publicar.py conectar    pide la clave de Meta (no se ve al pegarla), comprueba cuenta y permisos, y la guarda
  publicar.py reintentar  prueba otra vez una clave que quedó apartada
  publicar.py probar      sube el último reel a Meta y espera a que lo acepte, SIN publicarlo (caduca solo en 24 h)
  publicar.py turno       lo corre cron cada minuto: publica el de hoy si ya le toca o si el dueño lo pidió; casi siempre no hace nada
  publicar.py estado      dice cómo va, sin mostrar la clave

La clave queda en BASE/publicar.json (solo root) y el agente nunca la ve. En el estudio deja listo/FECHA/publicado.json y dia/publicador.json;
de ahí lee guia/PUBLICACION.txt, dia/hoy-no.txt y dia/publicar-ya.txt, que el agente cambia con scripts/publicacion.mjs.
Nunca publica dos veces: antes de subir revisa que el perfil no lo tenga ya (aunque lo haya subido el dueño a mano), antes de publicar anota el intento,
y si se corta la conexión le pregunta a Meta si alcanzó a salir.

El video llega a Meta por dos vías oficiales que se turnan: Meta lo descarga de una dirección secreta de esta VM, que solo existe esos minutos, o se le manda
directo. La directa va de respaldo: su servidor corta a los 32 segundos y tardaba 22 cuando salía bien; falló 4 de cada 10 el 23-dic-2026 y 11 de 11 el 24.
"""
import fcntl, getpass, json, os, re, secrets, shutil, stat, subprocess, sys, time, urllib.error, urllib.parse, urllib.request
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone

E = os.environ.get
API, SUBE = E('API', 'https://graph.facebook.com'), E('SUBE', 'https://rupload.facebook.com')
VERSION, CUENTA, BASE = 'v27.0', E('INSTAGRAM_ACCOUNT', 'mi_cuenta'), E('BASE', '/var/lib/cafe-con-ia')
ESTUDIO = E('ESTUDIO', os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SECRETO, PENDIENTE, ID, REGISTRO, BITACORA = (f'{BASE}/{n}' for n in ('publicar.json', 'publicar-pendiente.json', 'cuenta-id', 'publicados.json', 'publicar.log'))
SALE, TOPE = '07:08', '10:00'  # igual que en scripts/comun.mjs; después de las 10 solo sale si el dueño lo pide
SITIO, AIRE = E('PUBLIC_HOST', 'reels.example.com'), E('AIRE')
RED = E('PROXY_NETWORK', 'proxy')  # la red de Docker donde escucha Traefik
# AIRE: para probar sin abrir un servidor de verdad
PAUSA, ESPERA, DESCANSO = float(E('PAUSA', '5')), float(E('ESPERA', '5')), float(E('DESCANSO', '600'))
INTENTOS = 8  # cuatro por cada vía
RECHAZO = -1  # Meta recibió el video y no lo aceptó
VUELTAS = 3   # si ni así se pudo, otra vuelta a los 10 minutos; a la tercera se rinde y le avisa al agente
NECESITA = {'instagram_basic', 'instagram_content_publish'}
ACEPTA = NECESITA | {'instagram_manage_insights', 'public_profile', 'pages_show_list', 'pages_read_engagement', 'business_management'}
aqui = lambda: datetime.now(timezone.utc) - timedelta(hours=6)  # Monterrey, sin horario de verano
ahora = lambda: datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
hoy = lambda: E('FECHA') or aqui().strftime('%Y-%m-%d')
hora = lambda: E('HORA') or aqui().strftime('%H:%M')


class Falla(Exception):
    def __init__(self, texto, codigo=0, red=False):
        super().__init__(texto); self.codigo, self.red = codigo, red


# ---------- Meta ----------
def llama(clave, url, datos=None, cuerpo=None, encabezados=None, intentos=3):
    """Una llamada a Meta. La clave va en el encabezado, nunca en la dirección ni en la bitácora."""
    for n in range(intentos):
        try:
            d = cuerpo if cuerpo is not None else urllib.parse.urlencode(datos).encode() if datos is not None else None
            r = urllib.request.Request(url, data=d, headers={'Authorization': f'OAuth {clave}', 'User-Agent': 'reel/1.0', **(encabezados or {})})
            with urllib.request.urlopen(r, timeout=600 if cuerpo is not None else 60) as f: return json.load(f)
        except urllib.error.HTTPError as e:
            try: t = json.loads(e.read().decode('utf8', 'replace'))
            except ValueError: t = {}
            x = t.get('error') if isinstance(t.get('error'), dict) else t.get('debug_info') or {}
            pasajero = e.code >= 500 or e.code == 429 or bool(x.get('is_transient')) or x.get('code') in (1, 2, 4, 17)
            error = Falla(str(x.get('error_user_msg') or x.get('message') or f'HTTP {e.code}').replace(clave, '…')[:300], x.get('code', e.code), pasajero)
        except (urllib.error.URLError, TimeoutError, ConnectionError, json.JSONDecodeError) as e:
            pasajero, error = True, Falla(f'sin conexión con Meta ({type(e).__name__})', 0, True)
        if not pasajero or n == intentos - 1: raise error
        time.sleep(PAUSA * 2 ** n)


# ---------- Archivos propios, en BASE ----------
def lee(p):
    try:
        with open(p, encoding='utf8') as f: return json.load(f)
    except (FileNotFoundError, ValueError): return None


def guarda(p, d):
    fd = os.open(p + '.tmp', os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, 'w', encoding='utf8') as f: json.dump(d, f, ensure_ascii=False, indent=1); f.flush(); os.fsync(f.fileno())
    os.replace(p + '.tmp', p)


# ---------- Archivos del estudio ----------
# El estudio es del agente y este programa corre como root: aquí nunca se sigue un enlace, ni al leer ni al escribir
def entra(sub):
    fd = os.open(ESTUDIO, os.O_RDONLY | os.O_NOFOLLOW | os.O_DIRECTORY)
    for parte in sub.split('/'):
        try: otro = os.open(parte, os.O_RDONLY | os.O_NOFOLLOW | os.O_DIRECTORY, dir_fd=fd)
        finally: os.close(fd)
        fd = otro
    return fd


def trae(sub, nombre, tope=-1):
    """Lo que dice un archivo y de cuándo es. (b'', 0) si no está."""
    try: d = entra(sub)
    except OSError: return b'', 0
    try: f = os.open(nombre, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=d)
    except OSError: return b'', 0
    finally: os.close(d)
    try:
        e = os.fstat(f)
        if not stat.S_ISREG(e.st_mode): return b'', 0
        with os.fdopen(f, 'rb', closefd=False) as x: return x.read(tope), e.st_mtime
    finally: os.close(f)


def cuando(sub, nombre): return trae(sub, nombre, 0)[1]
def dice(sub, nombre): return trae(sub, nombre, 200)[0].decode('utf8', 'replace').strip()


def ficha(sub, nombre):
    try: d = json.loads(trae(sub, nombre, 5000)[0])
    except ValueError: return {}
    return d if isinstance(d, dict) else {}


def deja(sub, nombre, d):
    """Escribe a nombre del agente. Primero uno temporal y luego el cambio: nunca queda a medias."""
    try: c = entra(sub)
    except OSError: return
    try:
        u, t = os.fstat(c), nombre + '.tmp'
        try: os.unlink(t, dir_fd=c)
        except FileNotFoundError: pass
        with os.fdopen(os.open(t, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600, dir_fd=c), 'w', encoding='utf8') as f:
            json.dump(d, f, ensure_ascii=False); os.fchown(f.fileno(), u.st_uid, u.st_gid); os.fchmod(f.fileno(), 0o644)
        os.replace(t, nombre, src_dir_fd=c, dst_dir_fd=c)
    finally: os.close(c)


def avisa(**x):
    """Lo que el agente puede saber: si hay clave y qué pasó hoy."""
    deja('dia', 'publicador.json', {'conectado': os.path.exists(SECRETO), 'fecha': hoy(), 'cuando': int(time.time()), **x})


def entrega(dia, r): deja(f'listo/{dia}', 'publicado.json', {k: r[k] for k in ('hecho', 'link') if r.get(k)})


# ---------- Conectar ----------
def revisa(clave):
    tiene = {p['permission'] for p in llama(clave, f'{API}/{VERSION}/me/permissions').get('data', []) if p.get('status', 'granted') == 'granted'}
    if NECESITA - tiene: raise Falla('a la clave le falta el permiso ' + ' y '.join(sorted(NECESITA - tiene)), 10)
    if tiene - ACEPTA: raise Falla('esa clave puede hacer de más (' + ', '.join(sorted(tiene - ACEPTA)) + ')', 10)


def busca_cuenta(clave):
    """Solo sirve la cuenta de CafeConIA: con la clave de otra cuenta no se conecta."""
    try: vistas = llama(clave, f'{API}/{VERSION}/me/assigned_instagram_accounts?fields=id,username&limit=50').get('data', [])
    except Falla as e:
        if e.codigo == 190 or e.red: raise
        vistas = []
    for x in vistas:
        if x.get('username') == CUENTA: return x['id']
    try: anotado = open(ID).read().strip()
    except FileNotFoundError: anotado = ''
    if re.fullmatch(r'\d{5,}', anotado) and llama(clave, f'{API}/{VERSION}/{anotado}?fields=username').get('username') == CUENTA: return anotado
    raise Falla(f'la clave no alcanza a ver la cuenta {CUENTA}; falta asignársela al usuario del sistema', 33)


def prueba(clave):
    try: revisa(clave); cuenta = busca_cuenta(clave)
    except Falla as e:
        if e.codigo in (190, 10): return f'No se conectó: {e}. No guardé nada.'
        guarda(PENDIENTE, {'clave': clave})
        return f'Todavía no se conecta: {e}.\nTu clave quedó apartada en la VM: no hace falta pegarla otra vez.'
    guarda(SECRETO, {'clave': clave, 'id': cuenta, 'guardado': ahora()})
    if os.path.exists(PENDIENTE): os.remove(PENDIENTE)
    avisa(); apunta('listo, conectado')
    print(f'\nListo, conectado con {CUENTA}. ' + ('El reel de hoy sale solo en unos minutos. ' if dice('dia', 'publicar-ya.txt') == hoy() else '') + 'Ya puedes cerrar esta pestaña.')


def conectar():
    print(f'Pega la clave que te dio Meta para {CUENTA} y presiona Enter. No se va a ver nada mientras la pegas; es normal.')
    for _ in range(3):
        clave = re.sub(r'[\s"\']|\x1b\[20[01]~', '', getpass.getpass('Clave: '))
        if re.fullmatch(r'[\w-]{60,}', clave): print('Revisando con Meta…', flush=True); return prueba(clave)
        print('Eso no parece la clave completa: debe ser una sola línea muy larga, sin espacios.')
    return 'No guardé nada.'


# ---------- Publicar ----------
def reel(sub):
    video, texto = trae(sub, 'video.mp4')[0], trae(sub, 'texto.txt', 20000)[0].decode('utf8').strip()
    if not video or not texto: raise Falla(f'no hay un reel terminado en {sub}')
    return video, texto


def en_perfil(s, texto):
    """El enlace del reel, si el perfil ya tiene uno con este mismo texto."""
    corto = lambda t: ' '.join((t or '').split())[:150]
    for x in llama(s['clave'], f"{API}/{VERSION}/{s['id']}/media?fields=caption,permalink&limit=5").get('data', []):
        if corto(x.get('caption')) == corto(texto): return x.get('permalink') or 'sin enlace'


@contextmanager
def al_aire(video):
    """Pone el video en una dirección secreta para que Meta lo descargue y la quita al terminar. Si la VM se apaga a medias, el servidor se cierra solo a los 20 minutos."""
    h, d, n = 'reel-' + secrets.token_hex(16), f'{BASE}/al-aire', 'cafeconia-reel'
    def quita():
        if not AIRE: subprocess.run(['docker', 'rm', '-f', n], capture_output=True)
        shutil.rmtree(d, ignore_errors=True)
    try:
        quita(); os.makedirs(d); r = f'traefik.http.routers.{n}'
        with open(f'{d}/video.mp4', 'wb') as f: f.write(video)
        os.chmod(d, 0o755); os.chmod(f'{d}/video.mp4', 0o644)
        etiquetas = ('traefik.enable=true', 'traefik.docker.network=' + RED, f'{r}.rule=Host(`{SITIO}`) && PathPrefix(`/{h}/`)', f'{r}.entrypoints=websecure', f'{r}.tls=true', f'traefik.http.services.{n}.loadbalancer.server.port=80')
        if not AIRE: subprocess.run(['docker', 'run', '--rm', '-d', '--name', n, '--network', RED, '--memory', '64m', '-v', f'{d}:/usr/share/nginx/html/{h}:ro', *(x for e in etiquetas for x in ('--label', e)),
                                     'nginx:alpine', 'timeout', '1200', 'nginx', '-g', 'daemon off;'], capture_output=True, timeout=60, check=True)
        url = f"{AIRE or 'https://' + SITIO}/{h}/video.mp4"
        for _ in range(30):  # mientras Traefik se entera, en esa dirección contesta otro servicio: por eso se compara el tamaño
            try:
                with urllib.request.urlopen(urllib.request.Request(url, method='HEAD'), timeout=10) as x:
                    if x.headers.get('Content-Length') == str(len(video)): break
            except (urllib.error.URLError, TimeoutError, ConnectionError): pass
            time.sleep(min(ESPERA, 1))
        else: raise Falla('el video no se alcanzó a ver desde internet', red=True)
        yield url
    except (subprocess.SubprocessError, OSError) as x: raise Falla(f'no se pudo abrir el enlace del video ({type(x).__name__})', red=True)
    finally: quita()


def sube(s, video, texto):
    """Deja el video en Meta, revisado y listo, sin publicarlo. Regresa el identificador."""
    if len(video) > 300e6: raise Falla('el video pesa más de 300 MB')
    if len(texto) > 2200: raise Falla('el texto pasa de 2,200 letras')
    def crea(**x): return llama(s['clave'], f"{API}/{VERSION}/{s['id']}/media", {'media_type': 'REELS', 'caption': texto, 'share_to_feed': 'true', 'is_ai_generated': 'true', 'thumb_offset': 0, **x})['id']
    def revisado(k):
        for _ in range(72):
            e = llama(s['clave'], f'{API}/{VERSION}/{k}?fields=status_code,status')
            if e.get('status_code') == 'FINISHED': return k
            if e.get('status_code') in ('ERROR', 'EXPIRED'): raise Falla(f"Instagram no aceptó el video: {e.get('status')}", RECHAZO, True)
            time.sleep(ESPERA)
        raise Falla('Instagram tardó demasiado en revisar el video', red=True)
    def por_enlace():
        with al_aire(video) as url: return revisado(crea(video_url=url))
    def directa():
        k = crea(upload_type='resumable')
        try: llama(s['clave'], f'{SUBE}/ig-api-upload/{VERSION}/{k}', cuerpo=video, encabezados={'offset': '0', 'file_size': str(len(video)), 'Content-Type': 'application/octet-stream'}, intentos=1)
        except Falla as e: raise Falla(f'no se pudo subir el video: {e}', e.codigo, e.codigo != 190)  # todavía no se publica nada: se empieza de nuevo sin riesgo
        return revisado(k)
    rechazos = 0
    for vuelta in range(INTENTOS):
        via = directa if vuelta % 2 else por_enlace
        try: return via()
        except Falla as e:
            print(f'{ahora()}  subida {vuelta + 1}, {via.__name__}: {e}', flush=True); rechazos += e.codigo == RECHAZO
            if rechazos == 2: raise Falla(str(e), RECHAZO)  # por las dos vías dijo que no: es el video
            if not e.red or vuelta == INTENTOS - 1: raise
            time.sleep(PAUSA)


def turno():
    dia, h, s = hoy(), hora(), lee(SECRETO)
    if ficha('dia', 'publicador.json').get('conectado') != bool(s): avisa()
    video = cuando(f'listo/{dia}', 'video.mp4')
    if not s or not video or dice('dia', 'hoy-no.txt') == dia or ficha(f'listo/{dia}', 'publicado.json').get('hecho'): return
    ya = cuando('dia', 'publicar-ya.txt') if dice('dia', 'publicar-ya.txt') == dia else 0
    # Solo sale por su cuenta si la clave ya estaba cuando quedó el video: si no, al dueño se le dijo que lo subiera él y saldría dos veces
    guardada = datetime.strptime(s['guardado'], '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc).timestamp()
    if not ya and not (dice('guia', 'PUBLICACION.txt').lower().startswith('autom') and SALE <= h < TOPE and video > guardada): return
    reg = lee(REGISTRO)
    if reg is None and os.path.exists(REGISTRO):
        avisa(error='el registro de lo publicado está dañado y no publico para no repetir', final=True); raise Falla('no pude leer publicados.json')
    reg = reg or {}; r = reg.setdefault(dia, {})
    if r.get('hecho'): return entrega(dia, r)
    if ya > r.get('falla_en', 0): r.pop('fallas', None)  # lo pidió otra vez: la cuenta empieza de nuevo
    elif r.get('fallas', 0) >= VUELTAS or time.time() - r.get('falla_en', 0) < DESCANSO: return
    try: publica(dia, s, reg, r, video)
    except Exception as x:
        e = x if isinstance(x, Falla) else Falla(f'{type(x).__name__}: {x}')
        if r.get('hecho'): raise e  # sí salió; lo que falló fue anotarlo en el estudio, y el próximo minuto se corrige
        r.update(fallas=r.get('fallas', 0) + 1 if e.red else VUELTAS, falla_en=time.time()); guarda(REGISTRO, reg)
        if e.codigo == 190: os.replace(SECRETO, PENDIENTE); e = Falla(f'Meta ya no acepta la clave ({e})', 190)
        avisa(error=str(e), final=r['fallas'] >= VUELTAS); raise e


def publica(dia, s, reg, r, de):
    def anota(**x): r.update(x); guarda(REGISTRO, reg)
    video, texto = reel(f'listo/{dia}'); media = None
    def salio(k): return en_perfil(s, texto) or (k and llama(s['clave'], f'{API}/{VERSION}/{k}?fields=status_code').get('status_code') == 'PUBLISHED' and 'sin enlace')
    link = salio(r.get('intento'))  # si un intento anterior sí salió y solo se perdió la respuesta, no se repite
    if not link:
        avisa(fase='subiendo'); k = sube(s, video, texto)
        if dice('dia', 'hoy-no.txt') == dia or cuando(f'listo/{dia}', 'video.mp4') != de: avisa(); return print(f'{ahora()}  Lo frenaron o pidieron un cambio mientras subía: no lo publico.')
        anota(intento=k); duda = False
        for vuelta in range(3):
            try: media = llama(s['clave'], f"{API}/{VERSION}/{s['id']}/media_publish", {'creation_id': k}, intentos=1)['id']; break
            except Falla as e:
                duda = duda or e.red  # se perdió la respuesta: pudo haber salido, y Meta puede tardar un par de minutos en admitirlo
                for _ in range(24 if duda else 1):
                    time.sleep(ESPERA); link = salio(k)
                    if link: break
                if link: break
                if not e.red or vuelta == 2: raise
    anota(hecho=hora(), media=media)
    if media:
        try: link = llama(s['clave'], f'{API}/{VERSION}/{media}?fields=permalink').get('permalink')
        except Falla: link = None
    link = link if str(link).startswith('https://') else None
    anota(link=link); entrega(dia, r); avisa()
    print(f"{ahora()}  Publicado el del {dia}: {link or 'sin enlace todavía'}")


def probar():
    s = lee(SECRETO)
    if not s: return 'Todavía no hay clave guardada.'
    listas = sorted((d for d in os.listdir(f'{ESTUDIO}/listo') if re.fullmatch(r'\d{4}-\d\d-\d\d', d) and cuando(f'listo/{d}', 'video.mp4')), reverse=True)
    if not listas: return 'No hay ningún reel para probar.'
    fin = f"PRUEBA BIEN: Instagram aceptó el reel del {listas[0]} (borrador {sube(s, *reel(f'listo/{listas[0]}'))}). No se publicó."
    print(fin); apunta(fin)


def estado():
    s = lee(SECRETO); print(f"Clave guardada el {s['guardado']}." if s else 'No hay clave guardada.' + (' Hay una apartada.' if os.path.exists(PENDIENTE) else ''))
    for k, v in list((lee(REGISTRO) or {}).items())[-5:]: print(k, f"publicado a las {v['hecho']}" if v.get('hecho') else f"sin publicar, {v.get('fallas', 0)} fallas", v.get('link') or '')


def apunta(txt):
    with open(BITACORA, 'a', encoding='utf8') as f: f.write(f'{ahora()}  {orden}: {txt}\n')


if __name__ == '__main__':
    os.umask(0o077); orden = (sys.argv[1:] or ['estado'])[0]
    hace = {'conectar': conectar, 'probar': probar, 'estado': estado, 'turno': turno,
            'reintentar': lambda: prueba(lee(PENDIENTE)['clave']) if lee(PENDIENTE) else 'No hay ninguna clave apartada.'}.get(orden)
    if not hace: sys.exit(__doc__)
    if orden in ('turno', 'probar'):  # nunca dos subidas a la vez
        candado = open(f'{BASE}/publicar.lock', 'w')
        try: fcntl.flock(candado, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError: sys.exit(0 if orden == 'turno' else 'Ya hay una publicación en curso.')
    try: fin = hace()
    except Falla as e: fin = f'ERROR: {e}'
    except KeyboardInterrupt: sys.exit('\nCancelado.')
    if fin: apunta(fin)
    sys.exit(1 if fin and orden == 'turno' else fin)
