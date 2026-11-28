# Álbum de la familia

App web privada (instalable en iPhone y Android) para ver y organizar las fotos de la familia.

- **Frontend**: HTML + JS sin compilación (carpeta raíz). Se publica con GitHub Pages.
- **Backend**: Supabase (base de datos y almacén privado `fotos`). En Authentication hay que desactivar «Confirm email»: el registro ya está limitado por un disparador a los correos de la tabla `familia`.
- **Acceso**: solo los correos de la tabla `familia`. Cada familiar entra por «Primera vez» y elige su contraseña.
- **Fotos**: al subir, el navegador crea una copia de 1600 px y una miniatura de 480 px. Con `guardarOriginales: true` (en `js/config.js`) también guarda el archivo original.

## Estructura
- `index.html`, `css/`, `js/app.js`, `js/config.js`, `manifest.webmanifest`, `sw.js`, `icons/`
- `supabase/migrations/` esquema con RLS y permisos explícitos

## Subir álbumes exportados del Mac
1. En Fotos del Mac, exporta cada álbum a su propia carpeta (todas dentro de una carpeta madre, p. ej. `Exportado`).
2. Abre la app en un ordenador, pulsa **Subir carpetas** y elige la carpeta madre (o arrástrala a la ventana).
3. Cada subcarpeta se convierte en un álbum. Las fotos repetidas se saltan, así que se puede repetir sin miedo.
