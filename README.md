# Observa Cidade — app mobile (Expo)

Aplicativo do projeto **Observa Cidade**, feito em React Native + Expo (SDK 58) e
consumido pela API Spring Boot do repositório `observacidade-backend`.

> **Repositórios do projeto**
> - App mobile: <https://github.com/ruaandsx/alerta_cidade>
> - Backend/API: <https://github.com/dyonxsz/observacidade-backend>

> **Publicação:** a Play Store está adiada. Nesta etapa são gerados e testados
> apenas **APKs de teste**. O painel web do prefeito, as telas por secretaria e a
> área do cidadão no computador entram na Fase 1.

## 1. Subir a API

No computador, dentro da pasta do backend:

```powershell
.\run-dev.cmd
```

O script lê o `.env` local (veja o README do backend), sobe o perfil `dev` e usa
H2 persistido em `./data`. Confira em <http://localhost:8080/health>.

Os testes do backend rodam com:

```powershell
.\mvnw.cmd test
```

## 2. Rodar o app em desenvolvimento

```powershell
npm install
npx expo start
```

Abra o **Expo Go** no celular e escaneie o QR code (o celular precisa estar na
mesma rede Wi-Fi do computador). Se o QR não funcionar, use "Enter URL manually"
com o endereço `exp://SEU_IP:8081` mostrado no terminal.

### Endereço da API

Em desenvolvimento, o app descobre o IP pelo endereço do Expo
(`http://SEU_IP:8080`). Se precisar trocar (outra rede, túnel, emulador), abra a
tela de login, toque em **Servidor** e informe o endereço, por exemplo:

- celular físico: `http://192.168.0.10:8080`
- emulador Android: `http://10.0.2.2:8080`
- túnel HTTPS: `https://sua-url.ngrok-free.app`

Também é possível definir por variável de ambiente:

```powershell
$env:EXPO_PUBLIC_API_URL = "http://192.168.0.10:8080"
npx expo start
```

O app envia `X-Municipio` em todas as requisições. Em desenvolvimento o padrão é
`demo` (município criado pelas migrações do backend). Para apontar para outro
município:

```powershell
$env:EXPO_PUBLIC_MUNICIPIO = "slug-do-municipio"
npx expo start
```

> O campo **Servidor** só aparece em desenvolvimento (`__DEV__`). Builds de APK e
> produção exigem `EXPO_PUBLIC_API_URL` com **HTTPS** e `EXPO_PUBLIC_MUNICIPIO`
> com o slug do município; ignoram qualquer endereço salvo no aparelho. Tráfego
> HTTP sem TLS fica bloqueado no build (`usesCleartextTraffic: false`).

## 3. Gerar APK de teste

**Opção A — EAS Build (na nuvem, recomendado)**

Antes do build, configure `EXPO_PUBLIC_API_URL` e `EXPO_PUBLIC_MUNICIPIO` no
bloco `build.preview.env` do `eas.json` ou nas variáveis de ambiente do projeto
no EAS. A URL precisa ser HTTPS e o município é o slug cadastrado no backend.
Definir as variáveis apenas no PowerShell local não garante que elas cheguem ao
servidor de build da EAS.

```powershell
npx eas-cli build -p android --profile preview
```

O perfil `preview` (em `eas.json`) gera um **APK** para instalação direta. Ao
terminar, o link do arquivo aparece no terminal e em
<https://expo.dev/accounts/dyonff7/projects/observa-cidade/builds>.

**Opção B — build local (precisa de Android SDK/NDK)**

```powershell
$env:EXPO_PUBLIC_API_URL = "https://sua-api-de-homologacao.example"
$env:EXPO_PUBLIC_MUNICIPIO = "slug-do-municipio"
npx expo prebuild --platform android --clean
cd android
.\gradlew.bat assembleRelease
```

APK gerado em:

```
android\app\build\outputs\apk\release\app-release.apk
```

> Em caminhos muito longos (Windows), o build local pode falhar no CMake. Nesse
> caso use o EAS Build.

Copie para o celular (cabo, Google Drive, WhatsApp) e instale liberando
"Instalar de fontes desconhecidas".

Requisitos para compilar: JDK 17+, Android SDK (platform 36, build-tools 36.0.0,
NDK 27.1.12297006). Defina `ANDROID_HOME` e o caminho do SDK em
`android/local.properties`.

## 4. Contas e segurança

Não há credencial padrão no repositório. O `SUPERADMIN` da plataforma é criado
pelo backend a partir de `APP_SUPERADMIN_EMAIL` e `APP_SUPERADMIN_SENHA`,
definidos no ambiente, e cadastra as prefeituras. No primeiro login, a conta é
obrigada a trocar a senha antes de acessar o restante do sistema.

O app:

- guarda o token no `expo-secure-store` (não no AsyncStorage comum);
- não envia token pela URL;
- mantém apenas o perfil mínimo no aparelho;
- bloqueia rotas até a troca da senha provisória;
- não pede microfone nem acesso amplo à galeria;
- usa HTTPS no build de produção.

## 5. O que o app faz

**Cidadão**
- Login e cadastro com JWT (`/auth/login`, `/auth/cadastro`)
- Minhas ocorrências com foto, status, urgência e comentários
- Nova ocorrência com câmera/galeria, GPS (`expo-location`) e endereço
- Editar/apagar as próprias ocorrências, conforme permissões vindas da API
- Histórico pessoal com resumo (total, em aberto, resolvidas)
- Notificações (lidas/não lidas) e suporte
- Meus dados e troca de senha
- **Assistente virtual** (ícone no topo): perguntas frequentes, respostas da base
  do backend e sugestões quando a IA está disponível

**Administrador**
- Painel com estatísticas reais (`/ocorrencias/estatisticas`)
- Filtros por status e atualização automática
- Detalhe da ocorrência, mudança de status (análise → andamento → resolvida)
- Resposta ao cidadão via comentário
- Gestão de usuários (promover a admin, excluir)
- **Assistente virtual** com métricas de uso (`/assistente/estatisticas`)

## 6. Estrutura

```
App.tsx                            navegação, auto-login e rota inicial
src/services/api.ts                fetch, JWT no SecureStore, URL configurável
src/services/auth.ts               login/cadastro/perfil/senha provisória
src/services/ocorrenciaService.ts  ocorrências, comentários e estatísticas
src/services/adminService.ts       usuários (paginado)
src/services/suporteService.ts     chamados de suporte
src/services/assistenteService.ts  chat do assistente (FAQ + IA)
src/hooks/useUsuarioLogado.ts      carrega o perfil do backend
src/screens/                       telas do cidadão e do administrador
src/components/                    componentes reutilizáveis
src/theme/                         tokens de cor, tipografia e espaçamento
```

## 7. Verificações

```powershell
npx tsc --noEmit
npx expo config --type public
npx expo export --platform android
```

O CI em `.github/workflows/ci.yml` roda esses passos e o gitleaks nos arquivos
versionados.

## 8. Documentação relacionada

- `docs/DECISOES.md` e `docs/PENDENCIAS-HUMANAS.md` ficam no repositório do
  backend, que é a referência do projeto.
- Antes de publicar na Play Store, o dono precisa concluir as pendências humanas
  (política de privacidade, exclusão de conta, formulário de segurança de dados e
  revisão de permissões).
