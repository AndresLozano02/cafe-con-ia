#!/bin/sh
# Lo que corre el agente. Arranca el video de hoy, espera a que termine y dice cómo quedó.
#   sh crear-video.sh                       el video de hoy (si se cortó, retoma donde iba)
#   sh crear-video.sh --cambio "más corto"  corrige el de hoy
#   sh crear-video.sh --otra                lo hace de nuevo con otras noticias
#   sh crear-video.sh --anterior            regresa el que estaba antes del último cambio
cd "$(dirname "$0")" && exec node scripts/lanzar.mjs "$@"
