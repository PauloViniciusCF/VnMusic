# VnMusic

**O teu leitor de música pessoal — azul, rápido e sincronizado.**

VnMusic é uma aplicação web progressiva (PWA) inspirada em leitores de música modernos, mas com
identidade própria em tons de azul. Importa os teus ficheiros de áudio, organiza playlists e ouve
tudo offline. Com o Supabase configurado, a biblioteca sincroniza entre o computador e o telemóvel.

![VnMusic](./public/icons/icon-512.png)

---

## ✨ Funcionalidades

- **Importação em massa** — seleciona ou arrasta vários ficheiros de áudio de uma só vez.
- **Metadados automáticos** — lê títulos, artistas, álbuns, ano e capas embutidas de MP3
  (ID3v1/ID3v2.3/ID3v2.4) e FLAC (Vorbis comments).
- **Sincronização na nuvem (opcional)** — com o Supabase configurado, músicas e playlists são
  enviadas para a nuvem e aparecem automaticamente nos outros dispositivos, em tempo real.
- **Downloads offline** — botão por música e por playlist para guardar o áudio no dispositivo.
  As músicas baixadas tocam sempre do armazenamento local, mesmo sem internet.
- **Playlists completas** — cria, renomeia, edita a descrição, adiciona músicas, remove e elimina;
  as alterações refletem-se em todos os dispositivos.
- **Músicas curtidas** — guarda as tuas favoritas num só clique.
- **Pesquisa instantânea** — filtra por título, artista, álbum ou nome de playlist, ignorando
  acentos e maiúsculas.
- **Leitor fixo no fundo** — reproduzir/pausar, anterior/seguinte, progresso interativo, volume,
  aleatório e repetição (tudo/uma).
- **Leitor em ecrã inteiro** — capa grande, fila de reprodução e controlos completos.
- **Atalhos de teclado** — `Espaço` reproduzir/pausar · `←`/`→` recuar/avançar 5 s ·
  `Shift`+`←`/`→` anterior/seguinte · `M` silenciar · `S` aleatório · `R` repetição.
- **Offline de verdade** — o áudio baixado, as capas e os metadados ficam no **IndexedDB**; o
  service worker guarda a aplicação em cache para abrir sem internet.
- **Instalável (PWA)** — adiciona ao ecrã principal no telemóvel ou instala no computador.
- **Modo offline simulado** — testa a experiência offline nas definições.
- **Exportar metadados** — descarrega um JSON com músicas, playlists e curtidas.
- **Interface em português europeu**, responsiva (telemóvel, tablet e desktop).

> Sem as variáveis do Supabase, o VnMusic funciona exatamente como antes: 100% local, sem pedidos
> a servidores externos.

---

## 🧰 Stack

| Camada          | Tecnologia                                      |
| --------------- | ----------------------------------------------- |
| UI              | React 18 + TypeScript                           |
| Estilos         | Tailwind CSS 3 + PostCSS                        |
| Build           | Vite 5                                          |
| Ícones          | lucide-react                                    |
| Nuvem (opcional)| Supabase (`@supabase/supabase-js`) — Postgres + Realtime · Cloudinary — ficheiros |
| Armazenamento   | IndexedDB (áudio, capas, metadados) + localStorage (playlists, curtidas, definições) |
| PWA             | Manifest + service worker próprios (sem plugins) |

---

## 🚀 Começar

Requisitos: **Node.js 18+** e npm.

```bash
npm install
npm run dev
```

Abre o endereço mostrado no terminal (normalmente `http://localhost:5173`).

### Scripts

| Comando          | Descrição                                             |
| ---------------- | ----------------------------------------------------- |
| `npm run dev`    | Servidor de desenvolvimento com hot reload            |
| `npm run build`  | Verificação TypeScript + build de produção em `dist/` |
| `npm run preview`| Serve o build de produção localmente                  |
| `npm run icons`  | Regenera os ícones PWA em `public/icons/`             |

> O service worker é registado **apenas no build de produção** (`npm run build` + `npm run preview`
> ou um alojamento real). Em desenvolvimento não interfere com o hot reload.

---

## ☁️ Configurar o Supabase (sincronização entre dispositivos)

A sincronização é **opcional**. Para ativar:

1. Cria um projeto em [supabase.com](https://supabase.com).
2. No **SQL Editor**, cola e executa o conteúdo de [`supabase/schema.sql`](./supabase/schema.sql).
   O script é idempotente e cria:
   - as tabelas `tracks` e `playlists`;
   - as permissões e políticas RLS de leitura/escrita para a chave pública;
   - (sem bucket: os ficheiros ficam no Cloudinary);
   - a publicação Realtime das duas tabelas.
3. Em **Project Settings → API**, copia o URL do projeto e a chave **publishable** (ou `anon`).
4. Cria um ficheiro `.env` na raiz (podes copiar `.env.example`):

   ```bash
   VITE_SUPABASE_URL=https://xxxxxxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...

   VITE_CLOUDINARY_CLOUD_NAME=xxxx
   VITE_CLOUDINARY_UPLOAD_PRESET=xxxx
   ```

5. Reinicia o `npm run dev` (as variáveis `VITE_*` são lidas no arranque).

### Como funciona

- **Importar**: o áudio e a capa são enviados para o **Cloudinary** e os metadados para a tabela
  `tracks` do Supabase (com os `secure_url` do Cloudinary em `audio_url`/`cover_url`).
  O áudio **não** fica guardado no dispositivo, apenas os metadados necessários para listar.
- **Reproduzir**: por omissão faz streaming do URL público. Se a música tiver sido baixada, toca
  do IndexedDB (funciona offline).
- **Baixar para offline**: o áudio e a capa são guardados no IndexedDB deste dispositivo. Existe um
  botão por música e por playlist.
- **Playlists**: criar, renomear, adicionar/remover músicas e eliminar são escritos na tabela
  `playlists` e propagados por Realtime aos outros dispositivos.
- **Arranque offline**: os metadados recebidos da nuvem ficam em cache no IndexedDB, por isso a
  biblioteca continua a aparecer (e as músicas baixadas a tocar) mesmo sem internet.
- **Eliminações offline**: são guardadas em `localStorage` como *tombstones* e aplicadas na nuvem
  quando a ligação volta, para que nada apagado reapareça.
- **Músicas antigas só locais**: em *Definições → Nuvem* há um botão para as enviar para a nuvem.

### ⚠️ Segurança

O `schema.sql` cria políticas **abertas** nas tabelas do Supabase: qualquer pessoa com o URL do
projeto e a chave pública consegue ler e escrever na biblioteca. Os ficheiros no Cloudinary ficam
acessíveis por URL público (upload unsigned). Isto é aceitável para uso pessoal, mas:

- mantém o repositório privado se não quiseres expor o URL do projeto;
- não uses esta configuração para uma biblioteca multiusador;
- para vários utilizadores, ativa o **Supabase Auth** e substitui as políticas por regras baseadas
  em `auth.uid()`.

---

## 📱 Instalar como aplicação

1. Faz o build e serve a aplicação (ou publica-a, por exemplo, no GitHub Pages).
2. **Android/Chrome/Edge** — menu do navegador → *Instalar aplicação* (ou o botão **Instalar** na
   barra lateral).
3. **iPhone/iPad/Safari** — botão *Partilhar* → *Adicionar ao ecrã principal*.
4. A aplicação abre em ecrã inteiro, sem barra de endereço.

---

## 🌐 Publicar no GitHub Pages

O Vite está configurado com `base: './'`, por isso o site funciona tanto na raiz como num
subcaminho (`https://utilizador.github.io/vnmusic/`).

```bash
npm run build
```

Publica o conteúdo de `dist/` (por exemplo, com a ação oficial *actions/deploy-pages* ou enviando
`dist` para a branch `gh-pages`). Não é necessária configuração de rotas no servidor: a navegação é
feita em memória e a aplicação não usa URLs profundos.

> Se usares a nuvem, define `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` como *secrets* no
> workflow antes do build — as variáveis são incorporadas no JavaScript no momento da compilação.

---

## 🎵 Formatos e metadados

- **Leitura de tags embutidas**: MP3 (ID3v1, ID3v2.3, ID3v2.4, incluindo `APIC` para capas) e FLAC
  (bloco Vorbis comment + `PICTURE`).
- **Duração**: obtida pelo próprio motor de áudio do navegador.
- **Reprodução**: depende do suporte do navegador — tipicamente MP3, M4A/AAC, WAV, OGG/Opus e FLAC.
- **Sem tags?** O VnMusic tenta adivinhar a partir do nome do ficheiro (`Artista - Título.ext`) e
  mostra uma capa gerada a partir do ID da música.

---

## 💾 Onde ficam os dados

| Dados                                   | Onde                          |
| --------------------------------------- | ----------------------------- |
| Ficheiros de áudio, capas, metadados    | IndexedDB (`vnmusic`)         |
| Músicas e playlists (se a nuvem estiver ativa) | Supabase (`tracks`, `playlists`) + Cloudinary (ficheiros) |
| Playlists, músicas curtidas, definições | localStorage                  |
| Estado do leitor (última faixa/posição) | localStorage                  |
| Aplicação (HTML/CSS/JS)                 | Cache do service worker       |

> ⚠️ Sem a nuvem, tudo está associado ao **navegador e ao dispositivo**. Limpar os dados do site,
> usar navegação privada ou desinstalar a aplicação apaga a biblioteca. Em iOS, o Safari pode
> remover dados de sites pouco utilizados — mantém a app instalada e faz exportação regular dos
> metadados em *Definições → Exportar metadados*.

---

## 🔒 Privacidade

- Sem contas e sem login.
- Sem analytics, sem rastreio e sem pedidos a servidores externos quando a nuvem está desligada.
- Com a nuvem ativa, os ficheiros vão apenas para o **teu** projeto Supabase.
- Sem limites artificiais: o espaço disponível depende da quota do navegador e do plano Supabase.

---

## 📁 Estrutura do projeto

```text
vnmusic/
├─ public/
│  ├─ icons/                  # Ícones PWA (192, 512, maskable, apple-touch)
│  ├─ favicon.svg
│  ├─ manifest.webmanifest
│  └─ sw.js                   # Service worker (cache do app shell)
├─ scripts/
│  └─ generate-icons.mjs      # Gera os PNG dos ícones sem dependências
├─ supabase/
│  └─ schema.sql              # Tabelas, RLS e Realtime
├─ src/
│  ├─ components/
│  │  ├─ import/              # Diálogo de importação em massa
│  │  ├─ layout/              # Sidebar, TopBar, MobileNav, RightPanel
│  │  ├─ player/              # PlayerBar, NowPlaying, ProgressBar
│  │  ├─ playlist/            # Cartões e modais de playlist
│  │  ├─ tracks/              # Lista de músicas e ações
│  │  ├─ ui/                  # Componentes base (Modal, Slider, Cover…)
│  │  └─ views/               # Home, Search, Library, Playlist, Liked, Settings
│  ├─ context/                # LibraryProvider, PlayerProvider, ToastProvider
│  ├─ lib/                    # IndexedDB, Supabase, Cloudinary, tags de áudio, capas, formatação
│  ├─ App.tsx
│  ├─ main.tsx
│  ├─ index.css
│  └─ types.ts
├─ .env.example               # Modelo das variáveis (Supabase + Cloudinary)
├─ index.html
├─ tailwind.config.js
└─ vite.config.ts
```

---

## 🧪 Notas de desenvolvimento

- O parser de metadados é implementado de raiz em `src/lib/audioTags.ts` (sem dependências
  externas).
- As capas são guardadas como `Blob` no IndexedDB e convertidas em `Object URL` com cache em
  memória, libertada quando uma música é apagada. Quando não há capa local, usa-se a `cover_url` da
  nuvem.
- A reprodução escolhe a fonte por esta ordem: **blob local → streaming da nuvem → erro offline**.
- A sincronização é *write-through* com leitura no arranque, ao voltar a ficar online, ao regressar
  ao primeiro plano e por subscrição Realtime.
- A fila de reprodução é uma fotografia no momento em que a reprodução começa; o modo aleatório
  reconstrói a ordem mantendo a faixa atual primeiro.
- O estado do leitor é guardado a cada 5 segundos e ao esconder/fechar a página; ao reabrir, a
  última faixa aparece pausada na posição anterior.

---

## 📄 Licença

Projeto pessoal e educativo. Podes usar, modificar e partilhar livremente. As músicas que
importares continuam a ser tuas — respeita os direitos dos autores.
