@gorest
Feature: GoRest - Users
  As a quality team
  We want to validate the user lifecycle end to end
  So that creation, update, retrieval and uniqueness rules work together

  # Emails get a unique suffix at runtime, so reruns and parallel runs never collide.
  # Every user created here is deleted when the scenario ends.

  @smoke @regression @e2e @write
  Scenario Outline: User lifecycle for the <gender> <status> user "<name>"
    Given a unique email with prefix "<emailPrefix>" stored as "originalEmail"
    And a unique email with prefix "<updatedEmailPrefix>" stored as "updatedEmail"

    # 1. Create the user
    When I create a GoRest user named "<name>" with gender "<gender>", status "<status>" and the stored email "originalEmail"
    Then the response status code is 201
    And the response header "content-type" contains "application/json"
    And the response matches the "gorestUser" schema
    And the response field "id" is a positive integer
    And the response field "email" equals the stored "originalEmail"
    And the response reflects the sent payload
    And I store the response field "id" as "userId"

    # 2. Update the email of the created user
    When I update the email of the GoRest user with the stored id "userId" to the stored email "updatedEmail"
    Then the response status code is 200
    And the response matches the "gorestUser" schema
    And the response field "id" equals the stored "userId"
    And the response field "email" equals the stored "updatedEmail"

    # 3. Get the user by id
    When I request the GoRest user with the stored id "userId"
    Then the response status code is 200
    And the response matches the "gorestUser" schema
    And the response field "id" equals the stored "userId"
    And the response field "email" equals the stored "updatedEmail"
    And the response field "name" equals "<name>"

    # 4. Try to create another user with the email that already exists
    When I create a GoRest user named "<name>" with gender "<gender>", status "<status>" and the stored email "updatedEmail"
    Then the response status code is 422
    And the response matches the "gorestFieldErrors" schema
    And the response reports the field "email" with the message "has already been taken"

    Examples:
      | name         | gender | status   | emailPrefix  | updatedEmailPrefix   |
      | Ana Torres   | female | active   | ana.torres   | ana.torres.updated   |
      | Luis Ramirez | male   | inactive | luis.ramirez | luis.ramirez.updated |

  # Text must survive the round trip byte for byte: accents, non-Latin scripts and emoji
  # (4-byte UTF-8) are the usual victims of a wrong charset in the API or its database.
  @regression @encoding @write
  Scenario Outline: Preserve the <script> characters of the name "<name>"
    Given a unique email with prefix "utf8.check" stored as "email"
    When I create a GoRest user named "<name>" with gender "female", status "active" and the stored email "email"
    Then the response status code is 201
    And the response header "content-type" contains "charset=utf-8"
    And the response field "name" equals "<name>"
    And I store the response field "id" as "userId"

    When I request the GoRest user with the stored id "userId"
    Then the response status code is 200
    And the response header "content-type" contains "charset=utf-8"
    And the response field "name" equals "<name>"

    Examples:
      | script           | name            |
      | accented Latin   | José Ñandú Peña |
      | Japanese         | 山田 太郎       |
      | Cyrillic         | Амина Иванова   |
      | emoji and umlaut | Zoë 🚀 Müller   |

  @regression @negative @write
  Scenario Outline: Reject the creation of a user with <reason>
    When I create a GoRest user named "<name>" with gender "<gender>", status "<status>" and email "<email>"
    Then the response status code is 422
    And the response matches the "gorestFieldErrors" schema
    And the response reports the field "<field>" with the message "<message>"

    Examples:
      | reason             | name    | gender  | status  | email               | field  | message        |
      | a blank name       |         | female  | active  | no.name@example.com | name   | can't be blank |
      | a blank email      | QA User | male    | active  |                     | email  | can't be blank |
      | a malformed email  | QA User | male    | active  | not-an-email        | email  | is invalid     |
      | an invalid gender  | QA User | unknown | active  | bad.gen@example.com | gender | can't be blank |
      | an invalid status  | QA User | female  | pending | bad.sta@example.com | status | can't be blank |

  @regression @negative
  Scenario Outline: Get the non-existent user with id <id>
    When I request the GoRest user with id <id>
    Then the response status code is 404
    And the response field "message" equals "<message>"

    Examples:
      | id | message            |
      | 0  | Resource not found |
      | 1  | Resource not found |
