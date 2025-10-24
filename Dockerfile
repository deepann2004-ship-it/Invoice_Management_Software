# 1. Base Image: Use an official Node.js image.
# Using a specific version is good practice.
FROM node:18-alpine

# 2. Set the working directory inside the container
WORKDIR /app

# 3. Copy package files and install dependencies
# This step is separated to leverage Docker's caching.
COPY package.json ./
COPY pnpm-lock.yaml ./
RUN npm install -g pnpm
RUN pnpm install

# 4. Copy the rest of your app's code
COPY . .

# 5. Build your Next.js app for production
RUN pnpm build

# 6. Expose the port Next.js runs on
EXPOSE 3000

# 7. Define the command to start the app
CMD ["pnpm", "start"]