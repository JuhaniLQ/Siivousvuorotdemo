FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /workspace
COPY pom.xml .
COPY src/main ./src/main
RUN mvn -B -Dmaven.test.skip=true package

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /workspace/target/*.jar /app/application.jar
ENV SPRING_PROFILES_ACTIVE=hosted-demo
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=55"
EXPOSE 10000
ENTRYPOINT ["java", "-jar", "/app/application.jar"]
