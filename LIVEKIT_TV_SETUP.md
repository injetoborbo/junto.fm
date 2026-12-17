# Junto.TV — LiveKit em produção

A Junto.TV usa o LiveKit Cloud como SFU para distribuir vídeo local e compartilhamento de tela. O servidor Node.js/Render transporta somente sinalização, estado da sala e emissão de tokens: **não recebe upload do arquivo, não armazena o vídeo e não faz proxy de frames**.

## Fluxo de arquivo local

1. O administrador seleciona um arquivo suportado pelo navegador.
2. O navegador cria um `URL.createObjectURL(file)` local e reproduz o arquivo em um elemento `<video>`. Essa URL `blob:` nunca é enviada aos outros participantes.
3. `captureStream()` (ou `mozCaptureStream()`) captura a reprodução. O vídeo é publicado como uma track LiveKit; o áudio é enviado como track estéreo separada via Web Audio quando disponível, com fallback para áudio nativo da captura.
4. O administrador mantém o controle do arquivo original. Play, pause e seek são refletidos no estado Socket.IO da sala; os espectadores continuam inscritos nas mesmas tracks LiveKit.
5. Ao abrir a Junto.TV como espectador durante uma transmissão local ou de tela, o cliente solicita autorização e assina as tracks automaticamente. O botão Assistir permanece como fallback/reconexão.

O tamanho do arquivo local não gera upload para Render. A duração, o codec e a capacidade de decodificação do navegador ainda importam: MKV/AVI só funcionam se o navegador conseguir decodificar os codecs internos. Para maior compatibilidade, prefira MP4 H.264/AAC.

## Configuração do serviço

No ambiente Render configure:

```
LIVEKIT_URL=wss://SEU-PROJETO.livekit.cloud
LIVEKIT_API_KEY=...
LIVEKIT_API_SECRET=...
```

- Nunca comite ou compartilhe `LIVEKIT_API_SECRET`.
- `LIVEKIT_URL` precisa usar `wss://`.
- O backend valida o dono da sala e emite tokens temporários: somente o administrador publica; espectadores autorizados podem assinar.
- O nome da sala LiveKit é derivado por hash do identificador da sala Junto.fm.

## Qualidade e áudio

- Vídeo local: teto de publicação configurado em 5 Mbps e até 1080p/30 FPS, conforme fonte e conexão.
- Publicação de vídeo sem simulcast; a preferência `maintain-framerate` é aplicada ao RTCRtpSender quando suportada.
- Áudio de arquivo é uma fonte de mídia já decodificada, não um microfone. Por isso não se aplicam filtros de captura de microfone como echo cancellation/noise suppression. A saída Web Audio é configurada em dois canais e publicada com preferência estéreo.
- O tráfego de saída do SFU cresce conforme quantidade de espectadores e qualidade. Verifique franquia e consumo no painel LiveKit.

## Teste ponta a ponta

1. Confirme no log de inicialização do Render: `[Junto.TV] LiveKit configurado e endpoint WSS válido.`
2. Abra a mesma sala em dois navegadores/dispositivos e use contas diferentes.
3. Como administrador, abra Junto.TV e transmita um MP4 H.264/AAC local.
4. No espectador, abra Junto.TV. A conexão LiveKit deve iniciar automaticamente, sem precisar enviar URL ou arquivo.
5. Confirme imagem, áudio, pause, play, avanço e encerramento. O espectador pode usar Ativar reprodução/som se o navegador bloquear autoplay.
6. Repita com um arquivo maior e uma rede de upload limitada. O arquivo não deve aparecer em requisições de upload ao Render; a saída de mídia deve aparecer no painel LiveKit.

## Diagnóstico

- **LiveKit indisponível:** conferir as três variáveis de ambiente e o endpoint WSS.
- **Conecta, mas não há imagem:** verificar `TrackPublished/TrackSubscribed`, suporte a `captureStream`, permissões e logs do console do navegador.
- **Imagem sem áudio:** verificar codec/container, faixa de áudio e se Web Audio conseguiu criar a track estéreo.
- **MKV/AVI não abre:** extensão não garante codec compatível; converter para MP4 H.264/AAC.
- **Espectador não recebe automaticamente:** abrir a Junto.TV depois de o estado da transmissão aparecer; o botão Assistir continua disponível para reconectar.
- A conexão LiveKit depende da CDN do cliente `livekit-client` e de acesso à internet.
