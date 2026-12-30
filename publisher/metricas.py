#!/usr/bin/env python3
"""Lee en Instagram los números de los reels de Café con IA y se los deja al estudio del agente.

  metricas.py conectar   pide la clave de Meta (no se ve al pegarla), comprueba que sea de la cuenta correcta y que no pueda hacer de más, y la guarda
  metricas.py reintentar prueba otra vez una clave que ya se pegó pero que todavía no alcanzaba los números
  metricas.py leer       lo que corre todos los días a las 4:45
  metricas.py estado     dice cómo va, sin mostrar la clave

La clave es de un usuario del sistema del portfolio comercial dueño de la app: desde octubre de 2026 Meta ya no da a las
apps nuevas el inicio de sesión con Instagram. Se crea sin vencimiento y con dos permisos: instagram_basic e
instagram_manage_insights. Meta da los permisos por usuario del sistema, no por clave: como el mismo usuario también publica
(ver publicar.py), aquí aparece además instagram_content_publish. Este programa solo lee.

Vive en la VM, fuera del contenedor del agente: la clave queda en BASE/instagram.json (solo la lee root) y el
agente nunca la ve. Al estudio solo le llega numeros/instagram.json, con los números. Meta enseña la clave una sola vez:
si sirve pero algo falta configurar, queda apartada en pendiente.json (también solo de root) para no pegarla de nuevo.
"""
import getpass, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone

API = os.environ.get('API', 'https://graph.facebook.com')
VERSION, CUENTA = 'v27.0', os.environ.get('INSTAGRAM_ACCOUNT', 'mi_cuenta')
BASE = os.environ.get('BASE', '/var/lib/cafe-con-ia')
SECRETO, HISTORIA, ID = f'{BASE}/instagram.json', f'{BASE}/historia.jsonl', f'{BASE}/cuenta-id'
PENDIENTE, BITACORA = f'{BASE}/pendiente.json', f'{BASE}/metricas.log'
ESTUDIO = os.environ.get('ESTUDIO', os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PAUSA = float(os.environ.get('PAUSA', '6'))
METRICAS = {'views': 'vistas', 'reach': 'alcance', 'reels_skip_rate': 'salto', 'ig_reels_avg_watch_time': 'visto',
            'shares': 'enviados', 'saved': 'guardados', 'likes': 'likes', 'comments': 'comentarios'}
NECESITA = {'instagram_basic', 'instagram_manage_insights'}
ACEPTA = NECESITA | {'instagram_content_publish', 'public_profile', 'pages_show_list', 'pages_read_engagement'}
ahora = lambda: datetime.now(timezone.utc)
iso = lambda d: d.strftime('%Y-%m-%dT%H:%M:%SZ')
fecha = lambda s: datetime.strptime(re.sub(r'(Z|\+00:?00)$', '', s), '%Y-%m-%dT%H:%M:%S').replace(tzinfo=timezone.utc)


class Falla(Exception):
    def __init__(self, texto, codigo=0, sub=0):
        super().__init__(texto); self.codigo, self.sub = codigo, sub


def pide(clave, ruta, **q):
    """Una consulta de lectura. La clave va en el encabezado, nunca en la dirección. Reintenta si es un tropiezo pasajero."""
    url = f'{API}/{ruta}' + ('?' + urllib.parse.urlencode(q) if q else '')
    for intento in range(4):
        try:
            r = urllib.request.Request(url, headers={'Authorization': f'Bearer {clave}', 'User-Agent': 'metricas/1.0'})
            with urllib.request.urlopen(r, timeout=30) as f:
                return json.load(f)
        except urllib.error.HTTPError as e:
            try: x = json.loads(e.read().decode('utf8', 'replace')).get('error') or {}
            except ValueError: x = {}
            pasajero = e.code >= 500 or e.code == 429 or x.get('is_transient') or x.get('code') in (1, 2, 4, 17)
            error = Falla(str(x.get('message') or f'HTTP {e.code}').replace(clave, '…')[:300], x.get('code', e.code), x.get('error_subcode', 0))
        except (urllib.error.URLError, TimeoutError, ConnectionError, json.JSONDecodeError) as e:
            pasajero, error = True, Falla(f'sin conexión con Meta ({type(e).__name__})')
        if not pasajero or intento == 3: raise error
        time.sleep(PAUSA * 3 ** intento)


def guarda(c, donde=SECRETO):
    os.makedirs(BASE, mode=0o700, exist_ok=True)
    fd = os.open(donde + '.tmp', os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, 'w') as f: json.dump(c, f)
    os.replace(donde + '.tmp', donde)


def lee_clave():
    try:
        with open(SECRETO) as f: return json.load(f)
    except FileNotFoundError:
        raise Falla('todavía no hay una clave guardada')


def revisa_permisos(clave):
    """Por qué no sirve la clave: le falta un permiso o puede hacer de más. None si está bien o si Meta no deja consultarlo."""
    try: tiene = {p['permission'] for p in pide(clave, f'{VERSION}/me/permissions').get('data', []) if p.get('status', 'granted') == 'granted'}
    except Falla as e:
        if e.codigo in (190, 0): raise
        return print('(Meta no me dejó consultar los permisos de la clave; sigo con lo demás.)')
    if tiene and NECESITA - tiene: return 'A la clave le falta el permiso ' + ' y '.join(sorted(NECESITA - tiene))
    if tiene - ACEPTA: return 'Esa clave puede hacer de más (' + ', '.join(sorted(tiene - ACEPTA)) + '). Crea otra solo con ' + ' e '.join(sorted(NECESITA))


def busca_cuenta(clave):
    """El identificador de la cuenta. A veces Meta no lista las cuentas asignadas aunque sí las deje leer: entonces sirve el
    anotado en BASE/cuenta-id, que no es secreto (sale en la configuración del portfolio)."""
    try: asignadas = pide(clave, f'{VERSION}/me/assigned_instagram_accounts', fields='id,username', limit=50).get('data', [])
    except Falla as e:
        if e.codigo in (190, 0): raise
        asignadas = []
    for x in asignadas:
        if x.get('username') == CUENTA: return x['id']
    try:
        with open(ID) as f: anotado = f.read().strip()
        if re.fullmatch(r'\d{5,}', anotado) and pide(clave, f'{VERSION}/{anotado}', fields='username').get('username') == CUENTA: return anotado
    except FileNotFoundError: pass
    except Falla as e:
        if e.codigo in (190, 0): raise
    raise Falla(f'la clave no alcanza a ver la cuenta {CUENTA}' + (f" (ve: {', '.join(str(x.get('username')) for x in asignadas)})" if asignadas else '') + '. Falta asignársela al usuario del sistema', 33)


def numeros_de(clave, id_):
    """Las métricas de un reel. Si Instagram rechaza el paquete completo, las pide una por una y se queda con las que haya."""
    def saca(r): return {METRICAS[m['name']]: (m.get('total_value') or (m.get('values') or [{}])[0]).get('value') for m in r.get('data', []) if m.get('name') in METRICAS}
    try: return saca(pide(clave, f'{VERSION}/{id_}/insights', metric=','.join(METRICAS))), None
    except Falla as e:
        if e.codigo in (190, 0): raise
        n, ultimo = {}, e
        for m in METRICAS:
            try: n.update(saca(pide(clave, f'{VERSION}/{id_}/insights', metric=m)))
            except Falla as x:
                if x.codigo in (190, 0): raise
                ultimo = x
        return n, None if n else ultimo


def junta(c, dias):
    yo = pide(c['clave'], f"{VERSION}/{c['id']}", fields='username,followers_count,media_count')
    campos, reels, sigue, primero = 'id,permalink,shortcode,timestamp,media_type,like_count,comments_count', [], '', None
    while True:
        r = pide(c['clave'], f"{VERSION}/{c['id']}/media", fields=campos, limit=50, **({'after': sigue} if sigue else {}))
        for m in r.get('data', []):
            if m.get('media_type') != 'VIDEO' or ahora() - fecha(m['timestamp']) > timedelta(days=dias): continue
            n, error = numeros_de(c['clave'], m['id'])
            primero = primero or error
            reels.append({'codigo': m.get('shortcode') or m.get('permalink', '').rstrip('/').split('/')[-1], 'link': m.get('permalink'), 'publicado': iso(fecha(m['timestamp'])),
                          'likes': m.get('like_count'), 'comentarios': m.get('comments_count'), **{k: v for k, v in n.items() if v is not None}, **({'sin_numeros': str(error)} if error else {})})
        sigue = (r.get('paging', {}).get('cursors') or {}).get('after') if r.get('paging', {}).get('next') else ''
        if not sigue or len(reels) >= 120: break
    return {'leido': iso(ahora()), 'cuenta': {'usuario': yo.get('username'), 'seguidores': yo.get('followers_count')}, 'reels': reels}, primero


def a_tres_dias(d):
    """A cada reel le anota los números que tenía a los tres días de publicado (la lectura de las 4:45, con unas 70 horas). Para comparar un reel con otro
    tienen que tener la misma edad: si no, ganan los más viejos. Salen de la historia, que guarda cada lectura."""
    lecturas = []
    try:
        with open(HISTORIA) as f:
            for l in f:
                try: lecturas.append(json.loads(l))
                except ValueError: pass
    except FileNotFoundError: pass
    for r in d['reels']:
        for l in [*lecturas, d]:
            horas, x = (fecha(l['leido']) - fecha(r['publicado'])).total_seconds() / 3600, next((q for q in l['reels'] if q['codigo'] == r['codigo']), {})
            if horas >= 69 and 'vistas' in x: r['a3'] = {**{k: x[k] for k in METRICAS.values() if k in x}, 'horas': round(horas)}; break


def entrega(nombre, d):
    """Deja el archivo en numeros/. Primero uno temporal y luego el cambio: nunca queda a medias."""
    txt = json.dumps(d, ensure_ascii=False, indent=1).encode()
    os.makedirs(f'{ESTUDIO}/numeros', exist_ok=True)
    with open(f'{ESTUDIO}/numeros/{nombre}.tmp', 'wb') as f: f.write(txt)
    os.replace(f'{ESTUDIO}/numeros/{nombre}.tmp', f'{ESTUDIO}/numeros/{nombre}')


def leer(dias=45):
    if not os.path.exists(SECRETO): return print(f'{iso(ahora())}  Todavía no hay clave de Meta: no leo nada.')
    try:
        d, _ = junta(lee_clave(), dias); a_tres_dias(d); entrega('instagram.json', d); entrega('error.json', {})
        with open(HISTORIA, 'a') as f: f.write(json.dumps(d, ensure_ascii=False) + '\n')
    except Falla as e:
        # El agente se entera de que falló y por qué; los últimos números buenos se quedan como estaban
        try: entrega('error.json', {'cuando': iso(ahora()), 'motivo': str(e), 'pide_clave': e.codigo == 190})
        except Falla: pass
        raise
    con = [r for r in d['reels'] if 'vistas' in r]
    print(f"{d['leido']}  {len(con)} de {len(d['reels'])} reels con números")
    return d


def conectar():
    print(f'Pega la clave que te dio Meta para {CUENTA} y presiona Enter. No se va a ver nada mientras la pegas; es normal.')
    for _ in range(3):
        clave = re.sub(r'[\s"\']|\x1b\[20[01]~', '', getpass.getpass('Clave: '))
        if re.fullmatch(r'[\w-]{60,}', clave): break
        print('Eso no parece la clave completa: debe ser una sola línea muy larga, sin espacios. Cópiala otra vez.')
    else: return 'No guardé nada.'
    print('Revisando con Meta, tarda unos segundos…', flush=True)
    return prueba(clave)


def reintentar():
    try:
        with open(PENDIENTE) as f: return prueba(json.load(f)['clave'])
    except FileNotFoundError: return 'No hay ninguna clave apartada.'


def prueba(clave):
    try:
        motivo = revisa_permisos(clave)
        if motivo: return motivo + '. No guardé nada.'
        c = {'clave': clave, 'id': busca_cuenta(clave), 'guardado': iso(ahora())}
        d, error = junta(c, 200)
        if error and not any('vistas' in r for r in d['reels']) and error.codigo in (10, 200, 3): raise Falla(f'la clave sirve, pero no deja ver las estadísticas: {error}', error.codigo)
    except Falla as e:
        if e.codigo == 190: return f'Meta no aceptó la clave: {e}. No guardé nada.'
        guarda({'clave': clave, 'guardado': iso(ahora())}, PENDIENTE)
        return f'Todavía no se conecta: {e}.\nTu clave quedó apartada en la VM, así que no hace falta pegarla otra vez.'
    guarda(c)
    if os.path.exists(PENDIENTE): os.remove(PENDIENTE)
    entrega('instagram.json', d); entrega('error.json', {})
    with open(HISTORIA, 'a') as f: f.write(json.dumps(d, ensure_ascii=False) + '\n')
    con = [r for r in d['reels'] if 'vistas' in r]
    print(f"\nListo, conectado con {CUENTA}.")
    print(f"Encontré {len(d['reels'])} reels; {len(con)} ya traen números." + ('' if con or not d['reels'] else ' Los publicados antes de cambiar la cuenta pueden no traerlos; el próximo sí.'))
    for r in con[:5]:
        dia, visto = fecha(r['publicado']) - timedelta(hours=6), r.get('visto')
        print(f"  {dia:%Y-%m-%d}  {r['vistas']} vistas", f"· se fue en 3 s: {r['salto']}" if 'salto' in r else '', f"· lo vieron {visto / 1000 if visto > 300 else visto:.1f} s" if visto else '')
    print('Desde mañana se leen solos a las 4:45, antes de hacer el video.')


def estado():
    print(f"Clave guardada el {lee_clave()['guardado'][:10]}.")
    try:
        with open(HISTORIA) as f: d = json.loads(f.readlines()[-1]); print(f"Última lectura: {d['leido']}, {sum('vistas' in r for r in d['reels'])} reels con números.")
    except (FileNotFoundError, IndexError): print('Todavía no se lee nada.')


if __name__ == '__main__':
    os.umask(0o077)
    orden = (sys.argv[1:] or ['estado'])[0]
    hace = {'conectar': conectar, 'reintentar': reintentar, 'leer': lambda: leer() and None, 'estado': estado}.get(orden)
    if not hace: sys.exit(__doc__)
    try:
        fin = hace()
        if orden in ('conectar', 'reintentar'):
            with open(BITACORA, 'a') as f: f.write(f"{iso(ahora())}  {orden}: {fin or 'listo, conectado'}\n")
        sys.exit(fin)
    except Falla as e: sys.exit(f'{iso(ahora())}  ERROR: {e}')
    except KeyboardInterrupt: sys.exit('\nCancelado. No guardé nada.')
