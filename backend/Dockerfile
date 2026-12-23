# ==============================================================================
# TermaGuard.AI Backend - Multi-Stage Build (Maven + Java 17 -> JRE 17 Alpine)
# ==============================================================================
FROM maven:3.9.9-eclipse-temurin-17 AS build

WORKDIR /app

# Cache Maven dependencies
COPY pom.xml .
RUN mvn dependency:go-offline -B

# Copy source and build executable JAR
COPY src ./src
RUN mvn clean package -DskipTests -B

# ==============================================================================
# Runtime Stage: Minimal Java 17 JRE
# ==============================================================================
FROM eclipse-temurin:17-jre-alpine

WORKDIR /app

RUN apk add --no-cache curl tzdata

ENV TZ=Asia/Kuala_Lumpur
ENV JAVA_OPTS="-Xms256m -Xmx512m"

COPY --from=build /app/target/termiguard-backend-1.0.0.jar /app/app.jar

EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD curl -fsS http://localhost:8080/api/v1/system/status > /dev/null || exit 1

ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar /app/app.jar"]
