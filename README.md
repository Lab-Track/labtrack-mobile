# LabTrack — Mobile

Aplicativo mobile do **LabTrack**, sistema de rastreio de empréstimos de materiais em laboratório, desenvolvido como projeto da disciplina **Projeto e Requisitos de Software** (IFMA).

## Stack

- [Expo](https://expo.dev) + [React Native](https://reactnative.dev)
- [Expo Router](https://docs.expo.dev/router/introduction/) — navegação por file-based routing (rotas em `src/app/`)
- TypeScript
- ESLint (`eslint-config-expo`)

## Pré-requisitos

- [Node.js](https://nodejs.org) 22.x (o projeto está pinado em `22.13.0` via Volta — se usar [Volta](https://volta.sh), a versão certa é selecionada automaticamente)
- npm (instalado junto com o Node.js)
- Git
- App [Expo Go](https://expo.dev/go) no celular (Android/iOS), **ou** Android Studio / Xcode para emulador
- A [API do LabTrack](https://github.com/LabTrack/labtrack-api) rodando (local ou acessível na rede)

## Como clonar o repositório

Via SSH (recomendado, requer chave SSH configurada na sua conta do GitHub e acesso à organização LabTrack):

```bash
git clone git@github.com:LabTrack/labtrack-mobile.git
cd labtrack-mobile
```

## Instalação

```bash
npm install
```

## Configuração do ambiente

Copie o arquivo de exemplo:

```bash
cp .env.example .env.local
```

Variável:

| Variável | Descrição |
|---|---|
| `EXPO_PUBLIC_API_URL` | URL base da API. Padrão (se a variável não for definida): `http://localhost:8080`. |

**Importante:** `localhost` só funciona quando o app abre no navegador (`npx expo start --web`) ou no emulador iOS. No **Expo Go em um celular físico** e no **emulador Android**, `localhost` aponta para o próprio dispositivo, não para o computador — use o IP da máquina que está rodando a API na rede local (ex.: `http://192.168.0.10:8080`), com celular e computador na mesma rede Wi-Fi. Para descobrir o IP: `ipconfig` (Windows) ou `ifconfig`/`ip a` (Mac/Linux).

## Rodando o projeto

Com a API no ar (veja o README do `labtrack-api`):

```bash
npx expo start
```

O terminal mostra um QR code (abra com o Expo Go) e opções para abrir em:

```bash
npx expo start --android   # emulador ou dispositivo Android
npx expo start --ios       # simulador iOS
npx expo start --web       # navegador
```

## Login de teste

Mesmo técnico de seed usado pela API (migration `V2__seed_test_technician.sql`):

- login: `tecnico.teste`
- senha: `Senha@123`

## Scripts disponíveis

| Comando | Descrição |
|---|---|
| `npm start` | Inicia o servidor de desenvolvimento do Expo |
| `npm run android` | Abre no emulador/dispositivo Android |
| `npm run ios` | Abre no simulador iOS |
| `npm run web` | Abre no navegador |
| `npm run lint` | Executa o ESLint (`expo lint`) |

## Estrutura de pastas

- `src/app/` — rotas (Expo Router); cada arquivo é uma tela, `_layout.tsx` define navegadores
- `src/auth/` — sessão e autenticação
- `src/components/` — componentes reutilizáveis
- `src/lib/` — client da API e utilitários
- `src/theme/` — cores, fontes e tema claro/escuro

## Observações

- Se `ios/` e `android/` não existirem na raiz, é esperado — são gerados sob demanda (Continuous Native Generation); não devem ser criados ou editados manualmente.
- Depois de adicionar uma biblioteca com código nativo, é necessário um development build (`npx expo run:android` / `run:ios`) — o Expo Go só inclui os módulos nativos que já vêm com ele.
- Use sempre `npx expo install <pacote>` em vez de `npm install` para adicionar dependências — ele resolve a versão compatível com a versão do Expo usada no projeto.
