# VnMusic

**O teu leitor de música pessoal — azul, rápido e 100% local.**

VnMusic é uma aplicação web progressiva (PWA) inspirada em leitores de música modernos, mas com
identidade própria em tons de azul. Importa os teus ficheiros de áudio, organiza playlists e ouve
tudo offline — sem contas, sem servidores, sem anúncios.

![VnMusic](./public/icons/icon-512.png)

---

## ✨ Funcionalidades

- **Importação em massa** — seleciona ou arrasta vários ficheiros de áudio de uma só vez.
- **Metadados automáticos** — lê títulos, artistas, álbuns, ano e capas embutidas de MP3
  (ID3v1/ID3v2.3/ID3v2.4) e FLAC (Vorbis comments).
- **Playlists completas** — cria, renomeia, edita a descrição, adiciona músicas, remove e elimina.
- **Músicas curtidas** — guarda as tuas favoritas num só clique.
- **Pesquisa instantânea** — filtra por título, artista, álbum ou nome de playlist, ignorando
  acentos e maiúsculas.
- **Leitor fixo no fundo** — reproduzir/pausar, anterior/seguinte, progresso interativo, volume,
  aleatório e repetição (tudo/uma).
- **Leitor em ecrã inteiro** — capa grande, fila de reprodução e controlos completos.
- **Atalhos de teclado** — `Espaço` reproduzir/pausar · `←`/`→` recuar/avançar 5 s ·
  `Shift`+`←`/`→` anterior/seguinte · `M` silenciar · `S` aleatório · `R` repetição.
- **Offline de verdade** — áudio, capas e metadados ficam no **IndexedDB**; o service worker
  guarda a aplicação em cache para abrir sem internet.
- **Instalável (PWA)** — adiciona ao ecrã principal no telemóvel ou instala no computador.
- **Modo offline simulado** — testa a experiência offline nas definições.
- **Exportar metadados** — descarrega um JSON com músicas, playlists e curtidas.
- **Interface em português europeu**, responsiva (telemóvel, tablet e desktop).

---

## 🧰 Stack

| Camada          | Tecnologia                                      |
| --------------- | ----------------------------------------------- |
| UI              | React 18 + TypeScript                           |
| Estilos         | Tailwind CSS 3 + PostCSS                        |
| Build           | Vite 5                                          |
| Ícones          | lucide-react                                    |
| Armazenamento   | IndexedDB (áudio, capas, metadados) + localStorage (playlists, curtidas, definições) |
| PWA             | Manifest + service worker próprios (sem plugins) |

Sem backend, sem base de dados externa, sem autenticação.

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

---

## 🎵 Formatos e metadados

- **Leitura de tags embutidas**: MP3 (ID3v1, ID3v2.3, ID3v2.4, incluindo `APIC` para capas) e FLAC
  (bloco Vorbis comment + `PICTURE`).
- **Duração**: obtida pelo próprio motor de áudio do navegador.
- **Reprodução**: depende do suporte do navegador — tipicamente MP3, M4A/AAC, WAV, OGG/Opus e FLAC.
- **Sem tags?** O VnMusic tenta adivinhar a partir do nome do ficheiro (`Artista - Título.ext`) e
  mostra uma capa gerada a partir do ID da música.

A capa e os metadados são lidos **no próprio dispositivo**; nenhum ficheiro é enviado para a
internet.

---

## 💾 Onde ficam os dados

| Dados                                   | Onde                          |
| --------------------------------------- | ----------------------------- |
| Ficheiros de áudio, capas, metadados    | IndexedDB (`vnmusic`)         |
| Playlists, músicas curtidas, definições | localStorage                  |
| Estado do leitor (última faixa/posição) | localStorage                  |
| Aplicação (HTML/CSS/JS)                 | Cache do service worker       |

> ⚠️ Tudo está associado ao **navegador e ao dispositivo**. Limpar os dados do site, usar
> navegação privada ou desinstalar a aplicação apaga a biblioteca. Em iOS, o Safari pode remover
> dados de sites pouco utilizados — mantém a app instalada e faz exportação regular dos metadados
> em *Definições → Exportar metadados*.

---

## 🔒 Privacidade

- Sem contas e sem login.
- Sem analytics, sem rastreio, sem pedidos a servidores externos.
- Sem limites artificiais: o espaço disponível depende da quota do navegador.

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
│  ├─ lib/                    # IndexedDB, tags de áudio, capas, formatação
│  ├─ App.tsx
│  ├─ main.tsx
│  ├─ index.css
│  └─ types.ts
├─ index.html
├─ tailwind.config.js
└─ vite.config.ts
```

---

## 🧪 Notas de desenvolvimento

- O parser de metadados é implementado de raiz em `src/lib/audioTags.ts` (sem dependências
  externas).
- As capas são guardadas como `Blob` no IndexedDB e convertidas em `Object URL` com cache em
  memória, libertada quando uma música é apagada.
- A fila de reprodução é uma fotografia no momento em que a reprodução começa; o modo aleatório
  reconstrói a ordem mantendo a faixa atual primeiro.
- O estado do leitor é guardado a cada 5 segundos e ao esconder/fechar a página; ao reabrir, a
  última faixa aparece pausada na posição anterior.

---

## 📄 Licença

Projeto pessoal e educativo. Podes usar, modificar e partilhar livremente. As músicas que
importares continuam a ser tuas — respeita os direitos dos autores.
