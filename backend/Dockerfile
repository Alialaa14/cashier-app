from node

WORKDIR /app

COPY package*.json ./

COPY  . . 

RUN npm install

RUN npm run prisma:generate

EXPOSE 3000

CMD ["sh", "-c", "npm run prisma:migrate && npm run start:dev"]
