# Modelos 3D (.glb)

Coloque aqui um arquivo chamado `figue.glb` para substituir automaticamente o modelo procedural da criatura Figue no jogo.

- Se `figue.glb` existir em `public/assets/models/figue.glb`, o `FigueMonster` carrega o modelo com `GLTFLoader` e reproduz automaticamente a animação principal via `AnimationMixer` (se houver animações no arquivo).
- Caso contrário, o jogo utiliza o modelo procedural grotesco em tempo real sem gerar erros no console.
