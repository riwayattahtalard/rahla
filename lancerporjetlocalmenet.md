cd ~/Desktop/Apps/Quarn-2
docker compose up -d            # base + backend
cd admin && npm run dev         # 1er terminal
cd mobile && npm start          # 2e terminal, depuis le dossier du projet