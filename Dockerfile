# Stage 1: Build the application with Eclipse Temurin 21 JDK
FROM eclipse-temurin:21-jdk-alpine AS builder
WORKDIR /app

# Copy Maven wrapper & pom from dinfolio-api
COPY dinfolio-api/.mvn/ .mvn
COPY dinfolio-api/mvnw dinfolio-api/pom.xml ./
RUN chmod +x mvnw && ./mvnw dependency:go-offline -B

# Copy backend source code & package fat JAR
COPY dinfolio-api/src ./src
RUN ./mvnw clean package -DskipTests

# Stage 2: Lean JRE image for deployment on Render Free Tier
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

COPY --from=builder /app/target/dinfolio-api-0.0.1-SNAPSHOT.jar app.jar

ENV PORT=8080
EXPOSE 8080

# Optimized for Render's 512MB RAM free container
ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=75.0", "-Djava.security.egd=file:/dev/./urandom", "-jar", "app.jar"]
