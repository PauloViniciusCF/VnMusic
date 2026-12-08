# VnMusic

**Plataforma pessoal de streaming de áudio — organiza, guarda e ouve a tua música em qualquer dispositivo.**

O VnMusic é uma aplicação web progressiva (PWA) com identidade visual própria em tons de azul.
Permite importar uma biblioteca de áudio, criar e organizar playlists, sincronizar tudo entre o
computador e o telemóvel e guardar músicas no dispositivo para ouvir sem internet.

![VnMusic](./public/icons/icon-512.png)

---

## Objetivo

Oferecer uma experiência de streaming pessoal, rápida e acessível em qualquer dispositivo:

- centralizar a biblioteca de músicas num único espaço;
- manter os metadados e as playlists sincronizados entre dispositivos;
- garantir reprodução fluida por streaming e disponibilidade offline quando necessário;
- preservar uma interface simples, responsiva e consistente em telemóvel, tablet e desktop.

---

## Funcionalidades

- **Importação de áudio** — seleção ou arrasto de vários ficheiros, com leitura automática de
  metadados e capas (ID3v1/ID3v2.3/ID3v2.4 e FLAC/Vorbis comments).
- **Streaming na nuvem** — o áudio é servido a partir de URLs públicos do Cloudinary.
- **Sincronização entre dispositivos** — músicas e playlists são guardadas no Supabase e
  propagadas em tempo real.
- **Downloads offline** — botão por música e por playlist; o áudio é guardado no IndexedDB local.
- **Letras sincronizadas** — letras LRC embutidas nas tags (USLT/SYLT/Vorbis comments) ou obtidas
  automaticamente no LRCLIB; a frase ativa é destacada, com scroll suave e clique para saltar.
- **Playlists completas** — criar, renomear, editar, adicionar/remover músicas e eliminar.
- **Músicas curtidas** — acesso rápido às favoritas.
- **Pesquisa instantânea** — por título, artista, álbum ou playlist, ignorando acentos.
- **Leitor completo** — reprodução, fila, progresso, volume, aleatório e repetição, com leitor em
  ecrã inteiro e atalhos de teclado.
- **PWA instalável** — instalação no ecrã principal e arranque offline da aplicação.
- **Interface em português europeu**, responsiva e acessível.

---

## Stack

| Camada            | Tecnologia                                                        |
| ----------------- | ----------------------------------------------------------------- |
| Interface         | React 18 + TypeScript                                             |
| Estilos           | Tailwind CSS 3 + PostCSS                                          |
| Build             | Vite 5                                                            |
| Ícones            | lucide-react                                                      |
| Base de dados     | Supabase (PostgreSQL + Realtime + RLS)                            |
| Ficheiros         | Cloudinary (upload unsigned, URLs públicas `secure_url`)          |
| Armazenamento local | IndexedDB (áudio, capas, metadados) + localStorage (playlists, definições) |
| Alojamento        | Vercel                                                            |
| PWA               | Manifest e service worker próprios                                |

---

## Arquitetura

```text
Browser (React + TypeScript)
├─ Supabase  →  metadados de músicas e playlists, sincronização Realtime
├─ Cloudinary → áudio e capas (URLs públicos)
├─ LRCLIB    →  letras sincronizadas (fallback quando não existem nas tags)
└─ IndexedDB → downloads offline, capas e metadados em cache
```

- **Supabase** guarda apenas dados estruturados: tabelas `tracks` e `playlists`.
- **Cloudinary** armazena os ficheiros de áudio e as imagens de capa; os URLs `secure_url` são
  gravados em `audio_url` e `cover_url`.
- **IndexedDB** guarda os downloads e os metadados em cache, permitindo listar e reproduzir a
  biblioteca mesmo sem ligação à internet.
- A aplicação funciona em modo 100% local quando as variáveis de ambiente não estão configuradas.

---

## Começar

Requisitos: **Node.js 18+** e npm.

```bash
npm install
npm run dev
```

Abre o endereço indicado no terminal (normalmente `http://localhost:5173`).

### Scripts

| Comando           | Descrição                                             |
| ----------------- | ----------------------------------------------------- |
| `npm run dev`     | Servidor de desenvolvimento com hot reload            |
| `npm run build`   | Verificação TypeScript + build de produção em `dist/` |
| `npm run preview` | Serve o build de produção localmente                  |
| `npm run icons`   | Regenera os ícones PWA em `public/icons/`             |

---

## Configuração

Cria um ficheiro `.env` na raiz com as credenciais dos serviços:

```bash
# Supabase — metadados e sincronização
VITE_SUPABASE_URL=https://xxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...

# Cloudinary — áudio e capas
VITE_CLOUDINARY_CLOUD_NAME=xxxx
VITE_CLOUDINARY_UPLOAD_PRESET=xxxx
```

### Supabase

1. Cria um projeto em [supabase.com](https://supabase.com).
2. Executa o conteúdo de [`supabase/schema.sql`](./supabase/schema.sql) no **SQL Editor**.
   O script cria as tabelas `tracks` e `playlists`, as permissões/RLS e a publicação Realtime.
   Se o projeto já existia, volta a correr o script para acrescentar a coluna `lyrics`.
3. Copia o URL do projeto e a chave pública para o `.env`.

### Cloudinary

1. Cria uma conta em [cloudinary.com](https://cloudinary.com).
2. Em **Settings → Upload**, cria um **upload preset** do tipo **unsigned**.
3. Copia o *cloud name* e o nome do preset para o `.env`.

> O preset tem de ser **unsigned**; caso contrário o upload a partir do browser é rejeitado.

---

## Deploy na Vercel

1. Importa o repositório na [Vercel](https://vercel.com).
2. Define as variáveis `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`,
   `VITE_CLOUDINARY_CLOUD_NAME` e `VITE_CLOUDINARY_UPLOAD_PRESET` nas definições do projeto.
3. A Vercel deteta automaticamente o Vite (`npm run build` → `dist/`).

---

## Onde ficam os dados

| Dados                                   | Localização                                    |
| --------------------------------------- | ---------------------------------------------- |
| Metadados de músicas e playlists        | Supabase (`tracks`, `playlists`)               |
| Letras embutidas nas tags               | Supabase (`tracks.lyrics`) + IndexedDB         |
| Letras obtidas no LRCLIB                | Cache local (localStorage)                     |
| Áudio e capas na nuvem                  | Cloudinary                                     |
| Downloads offline, capas e cache local  | IndexedDB (`vnmusic`)                          |
| Playlists, curtidas e definições locais | localStorage                                   |
| Aplicação (HTML/CSS/JS)                 | Cache do service worker                        |

> Sem configuração da nuvem, todos os dados ficam apenas no navegador e no dispositivo. Limpar os
> dados do site ou usar navegação privada apaga a biblioteca local.

---

## Privacidade

- Sem contas de utilizador e sem rastreio publicitário.
- Os ficheiros são enviados apenas para os serviços configurados pelo proprietário (Cloudinary e
  Supabase).
- Quando a música não traz letra nas tags, apenas o título e o artista são enviados ao
  [LRCLIB](https://lrclib.net) para procurar a letra; o resultado fica em cache local.
- Nenhum dado é partilhado com terceiros para além desses serviços.

---

## Estrutura do projeto

```text
vnmusic/
├─ public/                    # Ícones, manifest e service worker
├─ scripts/                   # Geração de ícones
├─ supabase/
│  └─ schema.sql              # Tabelas, RLS e Realtime
├─ src/
│  ├─ components/
│  │  ├─ import/              # Importação de ficheiros
│  │  ├─ layout/              # Sidebar, TopBar, MobileNav, RightPanel
│  │  ├─ player/              # Leitor de áudio
│  │  ├─ playlist/            # Cartões e modais de playlist
│  │  ├─ tracks/              # Lista de músicas e ações
│  │  ├─ ui/                  # Componentes base (Modal, Cover, AboutModal…)
│  │  └─ views/               # Início, Procura, Biblioteca, Playlist, Curtidas, Definições
│  ├─ context/                # LibraryProvider, PlayerProvider, ToastProvider
│  ├─ lib/                    # IndexedDB, Supabase, Cloudinary, metadados, formatação
│  ├─ App.tsx
│  ├─ main.tsx
│  ├─ index.css
│  └─ types.ts
├─ .env.example
├─ index.html
├─ tailwind.config.js
└─ vite.config.ts
```

---

## Autoria e Direitos

**Desenvolvido por Paulo Vinícius.**

© 2026 VnMusic — Todos os direitos reservados.

Este projeto é de uso pessoal e privado. Não é concedida autorização para copiar, modificar,
distribuir, publicar ou reutilizar o código, a interface ou os conteúdos, no todo ou em parte, sem
autorização expressa e por escrito do autor.
