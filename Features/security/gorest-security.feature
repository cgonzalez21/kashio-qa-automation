@gorest @security
Feature: GoRest - Authentication, authorization and transport security
  As a quality team
  We want to verify who can act on the API and how credentials travel
  So that a missing, forged or intercepted token cannot be used to change data

  @regression @negative @authentication @write
  Scenario Outline: Reject the creation of a user with <credentials> credentials
    Given a unique email with prefix "<emailPrefix>" stored as "email"
    When I create a GoRest user named "<name>" with gender "<gender>", status "<status>" and the stored email "email" using <credentials> credentials
    Then the response status code is 401
    And the response matches the "gorestMessage" schema
    And the response field "message" equals "<message>"

    Examples:
      | credentials  | name    | gender | status   | emailPrefix   | message               |
      | missing      | QA User | female | active   | no.token      | Authentication failed |
      | invalid      | QA User | male   | inactive | invalid.token | Invalid token         |
      # A valid token with one extra character: integrity of the credential is enforced.
      | tampered     | QA User | female | active   | tampered      | Invalid token         |
      | basic-scheme | QA User | male   | active   | basic.scheme  | Invalid token         |
      | schemeless   | QA User | female | inactive | no.scheme     | Invalid token         |

  # Authorization: a user created with our token is private to it. An anonymous client
  # gets 404 (the resource is hidden, so its existence is not leaked) and the data is intact.
  @regression @negative @authorization @write
  Scenario Outline: An anonymous client cannot <action> a user owned by another token
    Given a unique email with prefix "<emailPrefix>" stored as "email"
    When I create a GoRest user named "<name>" with gender "female", status "active" and the stored email "email"
    Then the response status code is 201
    And I store the response field "id" as "userId"
    When I try to <attempt> the GoRest user with the stored id "userId" using missing credentials
    Then the response status code is 404
    And the response field "message" equals "Resource not found"
    When I request the GoRest user with the stored id "userId"
    Then the response status code is 200
    And the response field "name" equals "<name>"

    Examples:
      | action | attempt                         | name          | emailPrefix  |
      | read   | read                            | Private Read  | authz.read   |
      | update | rename to "Changed By Intruder" | Private Write | authz.update |
      | delete | delete                          | Private Erase | authz.delete |

  @regression @transport
  Scenario Outline: Responses carry the security header <header>
    When I request the list of GoRest users using valid credentials
    Then the response status code is 200
    And the response header "<header>" contains "<expectedValue>"
    # Stateless bearer authentication: there is no session cookie to steal.
    And the response has no "set-cookie" header

    Examples:
      | header                    | expectedValue |
      | strict-transport-security | max-age=      |
      | x-content-type-options    | nosniff       |
      | x-frame-options           | SAMEORIGIN    |
      | cache-control             | private       |

  @regression @transport
  Scenario Outline: Plain HTTP is redirected to HTTPS with status <status>
    When I request the list of GoRest users over plain HTTP
    Then the response status code is <status>
    And the response header "location" contains "<expectedLocation>"

    Examples:
      | status | expectedLocation |
      | 301    | https://         |

  # Brute-force defense: every authenticated call is counted against a per-token quota.
  @regression @rate-limit
  Scenario Outline: Authenticated calls are counted against a rate limit of at least <minimumLimit>
    When I request the list of GoRest users using valid credentials
    Then the response status code is 200
    And the response reports a rate limit of at least <minimumLimit> call with a valid remaining count

    Examples:
      | minimumLimit |
      | 1            |
