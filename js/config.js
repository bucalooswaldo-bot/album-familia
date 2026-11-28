// Datos públicos del proyecto de Supabase (la clave "publishable" es pública por diseño;
// la seguridad la ponen las reglas RLS de la base de datos).
export const CONFIG = {
  supabaseUrl: 'https://axatlcpacaxzddklrvsf.supabase.co',
  supabaseKey: 'sb_publishable_-Um58Q771UGYtIBd34adfw_Tv7WtSZV',
  // true: guarda también el archivo original (para imprimir). false: solo copias reducidas.
  guardarOriginales: false, // prueba gratis (1 GB): solo copias reducidas
  // Tamaños de las copias que se generan al subir
  ladoMini: 480,
  ladoMedia: 1600,
  calidadMedia: 0.8,
};
