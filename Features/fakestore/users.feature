@fakestore @users
Feature: FakeStoreAPI - Users
  As a quality team
  We want to validate every user endpoint
  So that user accounts honor their contract for reads and writes

  @smoke @regression
  Scenario Outline: List users with limit <limit>
    When I request the list of users with limit <limit>
    Then the response status code is 200
    And the response header "content-type" contains "application/json"
    And the response is a list with exactly <limit> items
    And every item in the list matches the "user" schema

    Examples:
      | limit |
      | 1     |
      | 10    |

  @regression
  Scenario Outline: List users sorted in <order> order
    When I request the list of users with limit <limit> sorted in <order> order
    Then the response status code is 200
    And the list is sorted by "id" in <order> order

    Examples:
      | limit | order |
      | 5     | asc   |
      | 5     | desc  |

  @smoke @regression
  Scenario Outline: Get the existing user with id <id>
    When I request the user with id <id>
    Then the response status code is 200
    And the response header "content-type" contains "application/json"
    And the response matches the "user" schema
    And the response field "id" equals "<id>"
    And the response field "username" equals "<username>"

    Examples:
      | id | username |
      | 1  | johnd    |
      | 2  | mor_2314 |

  @regression @negative
  Scenario Outline: Get the non-existent user with id <id>
    When I request the user with id <id>
    Then the response status code is 200
    And the response body is empty

    Examples:
      | id    |
      | 0     |
      | 99999 |

  @smoke @regression @write
  Scenario Outline: Create the user "<username>"
    When I create a user with:
      | email          | <email>     |
      | username       | <username>  |
      | password       | <password>  |
      | name.firstname | <firstname> |
      | name.lastname  | <lastname>  |
      | phone          | <phone>     |
    Then the response status code is 201
    And the response header "content-type" contains "application/json"
    # Known limitation: the API answers only the generated id and does not echo the user,
    # so "sent equals received" cannot be asserted for this endpoint.
    And the response matches the "createdId" schema
    # The generated id is not stable between calls (the mock reuses ids), so no
    # follow-up read is asserted here; the id-reuse flow lives in the GoRest feature.
    And the response field "id" is a positive integer

    Examples:
      | email                | username  | password   | firstname | lastname | phone          |
      | ana.diaz@example.com | ana.diaz  | Str0ng#Pwd | Ana       | Diaz     | 1-555-010-2000 |
      | luis.paz@example.com | luis.paz  | An0ther#Pw | Luis      | Paz      | 1-555-010-3000 |

  @regression @negative @write
  Scenario Outline: Create a user with the invalid body <body>
    When I create a user with the raw body '<body>'
    Then the response status code is <status>
    And the response body contains the text '<expectedText>'

    Examples:
      | body       | status | expectedText |
      | {"email":  | 400    | Bad Request  |
      | not-json   | 400    | Bad Request  |
      # Known limitation: an empty object is accepted because the API validates no fields.
      | {}         | 201    | "id"         |

  @smoke @regression @write
  Scenario Outline: Replace the user with id <id>
    When I replace the user with id <id> with:
      | email          | <email>     |
      | username       | <username>  |
      | password       | <password>  |
      | name.firstname | <firstname> |
      | name.lastname  | <lastname>  |
      | phone          | <phone>     |
    Then the response status code is 200
    And the response field "email" equals "<email>"
    And the response field "name.firstname" equals "<firstname>"
    And the response reflects the sent payload

    Examples:
      | id | email                 | username  | password   | firstname | lastname | phone          |
      | 1  | john.new@example.com  | john.new  | N3w#Passwd | John      | Newman   | 1-555-020-1000 |
      | 5  | kate.new@example.com  | kate.new  | N3w#Secret | Kate      | Newton   | 1-555-020-2000 |

  @regression @write
  Scenario Outline: Partially update the <field> of the user with id <id>
    When I partially update the user with id <id> with:
      | <field> | <value> |
    Then the response status code is 200
    And the response field "<field>" equals "<value>"

    Examples:
      | id | field    | value               |
      | 1  | email    | patched@example.com |
      | 3  | username | patched.user        |

  @regression @negative @write
  Scenario Outline: Update the non-existent user with id <id>
    When I replace the user with id <id> with:
      | email | <email> |
    Then the response status code is 200
    # The API echoes the payload instead of answering 404.
    And the response field "email" equals "<email>"

    Examples:
      | id    | email             |
      | 99999 | ghost@example.com |
      | 88888 | none@example.com  |

  @smoke @regression @write
  Scenario Outline: Delete the user with id <id>
    When I delete the user with id <id>
    Then the response status code is 200
    And the response matches the "user" schema
    And the response field "id" equals "<id>"
    # The deleted user is still returned afterwards: the API does not persist deletions.
    When I request the user with id <id>
    Then the response status code is 200
    And the response field "id" equals "<id>"

    Examples:
      | id |
      | 1  |
      | 8  |

  @regression @negative @write
  Scenario Outline: Delete the non-existent user with id <id>
    When I delete the user with id <id>
    Then the response status code is 200
    And the response body is empty

    Examples:
      | id    |
      | 99999 |
      | 88888 |
